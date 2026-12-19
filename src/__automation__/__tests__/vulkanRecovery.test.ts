import {Platform} from 'react-native';
import DeviceInfo from 'react-native-device-info';
import * as RNFS from '@dr.pogodin/react-native-fs';
import type {LlamaContext} from 'llama.rn';
import {modelStore} from '../../store';
import {acquireKeepAwake} from '../../utils/keepAwake';
import {isVulkanRecoveryUrl} from '../vulkanRecoveryRoute';
import {runVulkanRecoveryProbe} from '../vulkanRecovery';

jest.mock('react-native-device-info', () => ({
  getBundleId: jest.fn(() => 'com.pocketpalai.e2e'),
}));
jest.mock('llama.rn', () => ({initLlama: jest.fn()}));
jest.mock('../../utils/keepAwake', () => ({acquireKeepAwake: jest.fn()}));
jest.mock('@dr.pogodin/react-native-fs', () => ({
  DocumentDirectoryPath: '/private',
  ExternalDirectoryPath: '/external',
  exists: jest.fn(),
  hash: jest.fn(),
  writeFile: jest.fn(),
}));
jest.mock('../../store', () => ({
  modelStore: {
    models: [],
    contextInitParams: {},
    addLocalModel: jest.fn(),
    setExperimentalVulkanSelection: jest.fn(),
    initContext: jest.fn(),
    acquireGeneration: jest.fn(),
    releaseContext: jest.fn(),
  },
}));

const HASH = '882e8d2db44dc554fb0ea5077cb7e4bc49e7342a1f0da57901c0802ea21a0863';
const FILE = '/private/PocketPal-Gemma3-4B-Q4_K_M-882e8d2d.gguf';
const FAILURE = 'RNLLAMA_FATAL_DECODE status=-3';
const store = modelStore as any;
const nativeApi = require('llama.rn');
const nativeInit = nativeApi.initLlama as jest.Mock;
const releaseAwake = jest.fn();
let gpu: LlamaContext;
let cpu: LlamaContext;
let recovery: Promise<void>;
let ended: Promise<void>;
let originalOS: typeof Platform.OS;

const finalStatus = () =>
  JSON.parse((RNFS.writeFile as jest.Mock).mock.calls.at(-1)[1]);
const context = (gpuEnabled: boolean): LlamaContext =>
  ({
    gpu: gpuEnabled,
    devices: gpuEnabled ? ['Vulkan0'] : [],
    release: jest.fn().mockResolvedValue(undefined),
    completion: jest.fn().mockImplementation(async (_params, callback) => {
      callback?.({token: 'synthetic fixture output'});
      return {text: 'not recorded', tokens_predicted: 8};
    }),
  }) as unknown as LlamaContext;

beforeEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
  originalOS = Platform.OS;
  Platform.OS = 'android';
  (global as any).__E2E__ = true;
  (DeviceInfo.getBundleId as jest.Mock).mockReturnValue('com.pocketpalai.e2e');
  (RNFS.exists as jest.Mock).mockResolvedValue(true);
  (RNFS.hash as jest.Mock).mockResolvedValue(HASH);
  (RNFS.writeFile as jest.Mock).mockResolvedValue(undefined);
  (acquireKeepAwake as jest.Mock).mockReturnValue(releaseAwake);
  Object.assign(store, {
    models: [{id: 'fixture', fullPath: FILE}],
    context: undefined,
    engine: undefined,
    isContextLoading: false,
    isGenerationBusy: false,
    benchmarkActive: false,
    contextInitParams: {},
    lastVulkanFallbackReason: null,
  });
  gpu = context(true);
  cpu = context(false);
  recovery = Promise.resolve();
  nativeInit
    .mockReset()
    .mockImplementation(async params => (params.no_gpu_devices ? cpu : gpu));
  store.addLocalModel.mockImplementation(async path => {
    store.models.push({id: 'fixture', fullPath: path});
  });
  store.initContext.mockImplementation(async model => {
    store.context = await nativeApi.initLlama({
      model: model.fullPath,
      devices: ['Vulkan0'],
      n_gpu_layers: -2,
    });
    store.activeModelId = model.id;
    store.engine = {};
  });
  store.acquireGeneration.mockImplementation(async () => {
    await recovery;
    if (!store.context) return null;
    const current = store.context;
    let end!: () => void;
    ended = new Promise<void>(resolve => {
      end = resolve;
    });
    const drained = ended;
    return {
      end: jest.fn(() => end()),
      engine: {
        completion: async (...args: any[]) => {
          try {
            return await current.completion(...args);
          } catch (error) {
            if (error instanceof Error && error.message === FAILURE) {
              store.lastVulkanFallbackReason = `vulkan_context_decode_failed: ${FAILURE}`;
              recovery = drained.then(async () => {
                await current.release();
                store.activeContextSettings = {
                  ...store.contextInitParams,
                  devices: ['CPU'],
                  no_gpu_devices: true,
                  n_gpu_layers: 0,
                };
                store.context = await nativeApi.initLlama(
                  store.activeContextSettings,
                );
              });
            }
            throw error;
          }
        },
      },
    };
  });
  store.releaseContext.mockImplementation(async () => {
    await recovery;
    await store.context?.release();
    store.context = undefined;
    store.engine = undefined;
  });
});
afterEach(() => {
  Platform.OS = originalOS;
  (global as any).__E2E__ = true;
  jest.useRealTimers();
  expect(nativeApi.initLlama).toBe(nativeInit);
});

it.each([
  null,
  undefined,
  '',
  'pocketpal://e2e/vulkan-recovery?path=anything',
  'pocketpal://e2e/vulkan-recovery/',
])('rejects noncanonical route %s', url => {
  expect(isVulkanRecoveryUrl(url)).toBe(false);
});
it('accepts exactly the argument-free route', () => {
  expect(isVulkanRecoveryUrl('pocketpal://e2e/vulkan-recovery')).toBe(true);
});
it('accepts the explicit offline probe package and records its identity', async () => {
  (DeviceInfo.getBundleId as jest.Mock).mockReturnValue(
    'com.pocketpalai.vulkan.probe',
  );
  expect(await runVulkanRecoveryProbe()).toBe(true);
  expect(finalStatus().packageId).toBe('com.pocketpalai.vulkan.probe');
});
it.each(['prod', 'ios', 'wrong_package'])(
  'refuses %s before touching storage or model state',
  async mode => {
    if (mode === 'prod') (global as any).__E2E__ = false;
    if (mode === 'ios') Platform.OS = 'ios';
    if (mode === 'wrong_package')
      (DeviceInfo.getBundleId as jest.Mock).mockReturnValue(
        'com.pocketpalai.vulkan',
      );
    await expect(runVulkanRecoveryProbe()).rejects.toThrow(
      'requires_isolated_android_e2e',
    );
    expect(RNFS.writeFile).not.toHaveBeenCalled();
    expect(store.initContext).not.toHaveBeenCalled();
  },
);
it.each([
  'context',
  'engine',
  'isContextLoading',
  'isGenerationBusy',
  'benchmarkActive',
])('refuses busy store: %s', async field => {
  store[field] = true;
  await expect(runVulkanRecoveryProbe()).rejects.toThrow(
    'probe_requires_idle_store',
  );
  expect(RNFS.writeFile).not.toHaveBeenCalled();
});
it('observes a partial GPU response, one delayed CPU replacement, real CPU tokens and cleanup', async () => {
  expect(await runVulkanRecoveryProbe()).toBe(true);
  expect(finalStatus()).toMatchObject({
    state: 'passed',
    initAttempts: 2,
    gpuCompletions: 1,
    cpuCompletions: 1,
    gpuReleases: 1,
    cpuReleases: 1,
    partialEvents: 1,
    cpuTokens: 8,
    nativeWorkMayStillBeActive: false,
    driverFaultTested: false,
    nativeErrorPropagationTested: false,
  });
  expect(finalStatus().checks).toEqual(
    expect.arrayContaining([
      'no_release_before_lease_end',
      'no_retry_before_lease_end',
      'partial_request_not_replayed',
      'config_preserved',
    ]),
  );
  expect(RNFS.hash).toHaveBeenCalledWith(FILE, 'sha256');
  expect(
    JSON.stringify((RNFS.writeFile as jest.Mock).mock.calls),
  ).not.toContain('synthetic fixture output');
  expect(releaseAwake).toHaveBeenCalledTimes(1);
});
it('registers the fixed local fixture through the existing model import', async () => {
  store.models = [];
  await runVulkanRecoveryProbe();
  expect(store.addLocalModel).toHaveBeenCalledWith(FILE);
  expect(finalStatus().state).toBe('passed');
});
it.each(['missing', 'hash', 'registration'])(
  'reports invalid fixture: %s without native load',
  async failure => {
    if (failure === 'missing')
      (RNFS.exists as jest.Mock).mockResolvedValue(false);
    if (failure === 'hash')
      (RNFS.hash as jest.Mock).mockResolvedValue('different');
    if (failure === 'registration') {
      store.models = [];
      store.addLocalModel.mockResolvedValue(undefined);
    }
    expect(await runVulkanRecoveryProbe()).toBe(false);
    expect(finalStatus().state).toBe('failed');
    expect(nativeInit).not.toHaveBeenCalled();
  },
);
it('rejects a readonly instrumentation boundary without changing it', async () => {
  Object.defineProperty(nativeApi, 'initLlama', {
    value: nativeInit,
    configurable: true,
    writable: false,
  });
  try {
    expect(await runVulkanRecoveryProbe()).toBe(false);
    expect(finalStatus().error).toBe('native_boundary_instrumentable');
  } finally {
    Object.defineProperty(nativeApi, 'initLlama', {
      value: nativeInit,
      configurable: true,
      writable: true,
    });
  }
});
it('rejects a CPU-only initial load', async () => {
  nativeInit.mockResolvedValue(cpu);
  expect(await runVulkanRecoveryProbe()).toBe(false);
  expect(finalStatus().error).toBe('actual_vulkan_context');
});
it.each(['zero_tokens', 'no_partial', 'native_error'])(
  'does not report GPU verification success on %s',
  async failure => {
    (gpu.completion as jest.Mock).mockImplementation(
      async (_params, callback) => {
        if (failure === 'native_error') throw new Error('native_test_failure');
        if (failure !== 'no_partial') callback?.({token: 'synthetic'});
        return {tokens_predicted: failure === 'zero_tokens' ? 0 : 8};
      },
    );
    expect(await runVulkanRecoveryProbe()).toBe(false);
    expect(finalStatus().state).toBe('failed');
  },
);
it('rejects a CPU completion failure and still releases the CPU context', async () => {
  (cpu.completion as jest.Mock).mockRejectedValue(
    new Error('cpu_test_failure'),
  );
  expect(await runVulkanRecoveryProbe()).toBe(false);
  expect(finalStatus()).toMatchObject({
    error: 'cpu_test_failure',
    cpuReleases: 1,
  });
});

it.each(['gpu', 'cpu'])(
  'reports a missing %s generation lease',
  async phase => {
    const acquire = store.acquireGeneration.getMockImplementation();
    if (phase === 'gpu') store.acquireGeneration.mockResolvedValueOnce(null);
    else
      store.acquireGeneration
        .mockImplementationOnce(acquire)
        .mockResolvedValueOnce(null);
    expect(await runVulkanRecoveryProbe()).toBe(false);
    expect(finalStatus().error).toBe(`${phase}_lease_granted`);
    expect(store.context).toBeUndefined();
  },
);

it.each([
  ['n_ctx', 2048],
  ['n_batch', 128],
  ['n_ubatch', 64],
  ['flash_attn_type', 'on'],
  ['cache_type_k', 'q8_0'],
  ['cache_type_v', 'q8_0'],
])('rejects CPU recovery with changed %s', async (field, value) => {
  nativeInit.mockImplementation(async params => {
    if (!params.no_gpu_devices) return gpu;
    store.activeContextSettings = {...params, [field as string]: value};
    return cpu;
  });
  expect(await runVulkanRecoveryProbe()).toBe(false);
  expect(finalStatus().error).toBe('config_preserved');
});

it('rejects CPU recovery retaining GPU parameters', async () => {
  nativeInit.mockImplementation(async params => {
    if (!params.no_gpu_devices) return gpu;
    store.activeContextSettings = {...params, n_gpu_layers: 8};
    return cpu;
  });
  expect(await runVulkanRecoveryProbe()).toBe(false);
  expect(finalStatus().error).toBe('explicit_cpu_params');
});

it('detects an unexpected automatic CPU replay', async () => {
  const acquire = store.acquireGeneration.getMockImplementation();
  store.acquireGeneration
    .mockImplementationOnce(acquire)
    .mockImplementationOnce(async () => {
      await recovery;
      await store.context.completion({prompt: 'unexpected replay'});
      return acquire();
    });
  expect(await runVulkanRecoveryProbe()).toBe(false);
  expect(finalStatus().error).toBe('partial_request_not_replayed');
});

it('reports a native initialization rejection and restores the boundary', async () => {
  nativeInit.mockRejectedValueOnce(new Error('init_test_failure'));
  expect(await runVulkanRecoveryProbe()).toBe(false);
  expect(finalStatus().error).toBe('init_test_failure');
});

it('reports a non-Error fixture IO rejection without exposing its value', async () => {
  (RNFS.exists as jest.Mock).mockRejectedValue('opaque_test_error');
  expect(await runVulkanRecoveryProbe()).toBe(false);
  expect(finalStatus().error).toBe('unknown_probe_error');
});
it('does not report success after release fails', async () => {
  (cpu.release as jest.Mock).mockRejectedValue(
    new Error('release_test_failure'),
  );
  expect(await runVulkanRecoveryProbe()).toBe(false);
  expect(finalStatus()).toMatchObject({state: 'failed', releaseFailures: 1});
});
it('restores instrumentation and active state when report writes fail', async () => {
  (RNFS.writeFile as jest.Mock).mockRejectedValue(
    new Error('disk_test_failure'),
  );
  await expect(runVulkanRecoveryProbe()).rejects.toThrow('disk_test_failure');
  expect(nativeApi.initLlama).toBe(nativeInit);
  (RNFS.writeFile as jest.Mock).mockResolvedValue(undefined);
  expect(await runVulkanRecoveryProbe()).toBe(true);
});

it('keeps duplicate-start protection until the final report write settles', async () => {
  let finishReport!: () => void;
  const reportDone = new Promise<void>(resolve => {
    finishReport = resolve;
  });
  let reportStarted = false;
  (RNFS.writeFile as jest.Mock).mockImplementation(async (_path, json) => {
    if (JSON.parse(json).phase === 'done') {
      reportStarted = true;
      await reportDone;
    }
  });
  const run = runVulkanRecoveryProbe();
  for (let i = 0; i < 120 && !reportStarted; i++) await Promise.resolve();
  expect(reportStarted).toBe(true);
  expect(await runVulkanRecoveryProbe()).toBe(false);
  expect(nativeInit).toHaveBeenCalledTimes(2);
  finishReport();
  expect(await run).toBe(true);
});
it('retains the active guard and native ownership on deadline until native work settles', async () => {
  jest.useFakeTimers();
  const gpuRelease = gpu.release;
  let finishInit!: (value: LlamaContext) => void;
  nativeInit.mockReturnValueOnce(
    new Promise<LlamaContext>(resolve => {
      finishInit = resolve;
    }),
  );
  const run = runVulkanRecoveryProbe();
  for (let i = 0; i < 30 && !nativeInit.mock.calls.length; i++)
    await Promise.resolve();
  expect(nativeInit).toHaveBeenCalledTimes(1);
  expect(await runVulkanRecoveryProbe()).toBe(false);
  jest.advanceTimersByTime(180_000);
  await Promise.resolve();
  await Promise.resolve();
  expect(finalStatus()).toMatchObject({
    state: 'timed_out',
    nativeWorkMayStillBeActive: true,
  });
  expect(gpuRelease).not.toHaveBeenCalled();
  finishInit(gpu);
  expect(await run).toBe(false);
  expect(finalStatus()).toMatchObject({
    state: 'timed_out',
    nativeWorkMayStillBeActive: false,
  });
});

it('contains a failed timeout report and restores ownership after late native completion', async () => {
  jest.useFakeTimers();
  const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
  let finishInit!: (value: LlamaContext) => void;
  nativeInit.mockReturnValueOnce(
    new Promise<LlamaContext>(resolve => {
      finishInit = resolve;
    }),
  );
  (RNFS.writeFile as jest.Mock).mockImplementation(async (_path, json) => {
    if (JSON.parse(json).state === 'timed_out')
      throw new Error('timeout_disk_failure');
  });
  try {
    const run = runVulkanRecoveryProbe();
    for (let i = 0; i < 30 && !nativeInit.mock.calls.length; i++)
      await Promise.resolve();
    jest.advanceTimersByTime(180_000);
    for (let i = 0; i < 8; i++) await Promise.resolve();
    expect(warning).toHaveBeenCalledWith(
      'VULKAN_RECOVERY_PROBE',
      'timeout_report_write_failed',
    );
    finishInit(gpu);
    await expect(run).rejects.toThrow('timeout_disk_failure');
    expect(nativeApi.initLlama).toBe(nativeInit);
    expect(releaseAwake).toHaveBeenCalledTimes(1);
  } finally {
    warning.mockRestore();
  }
});
