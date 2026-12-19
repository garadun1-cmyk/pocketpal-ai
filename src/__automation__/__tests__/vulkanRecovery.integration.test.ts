jest.unmock('../../store');

import {Platform} from 'react-native';
import {runInAction} from 'mobx';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {LlamaContext, initLlama, getBackendDevicesInfo} from 'llama.rn';
import {modelStore} from '../../store';
import NativeHardwareInfo from '../../specs/NativeHardwareInfo';
import {ModelOrigin} from '../../utils/types';
import {
  basicModel,
  mockLlamaContextParams,
} from '../../../jest/fixtures/models';
import {runVulkanRecoveryProbe} from '../vulkanRecovery';

jest.mock('react-native-device-info', () => ({
  __esModule: true,
  default: {
    ...jest.requireActual('react-native-device-info').default,
    getBundleId: jest.fn(() => 'com.pocketpalai.vulkan.probe'),
  },
}));
jest.mock('@dr.pogodin/react-native-fs', () => ({
  ...jest.requireActual('@dr.pogodin/react-native-fs'),
  DocumentDirectoryPath: '/probe',
}));
jest.mock('../../hooks/useMemoryCheck', () => ({
  hasEnoughMemory: jest.fn().mockResolvedValue(true),
}));
jest.mock('../../utils/keepAwake', () => ({
  acquireKeepAwake: jest.fn(() => jest.fn()),
}));
jest.mock('../../services/deviceRules/rules', () => ({
  fetchRules: jest.fn().mockResolvedValue(null),
}));
jest.mock('../../services/deviceRules/signals', () => ({
  readDeviceSignals: jest
    .fn()
    .mockResolvedValue({ramBytes: 12e9, socModel: 'MT6991'}),
}));

it('drives the real ModelStore recovery, lease, engine and CPU settings with mocked native contexts', async () => {
  const originalOS = Platform.OS;
  const settings = {...modelStore.contextInitParams};
  const nativeInit = initLlama as jest.Mock;
  const makeContext = (gpu: boolean) =>
    Object.assign(new LlamaContext(mockLlamaContextParams), {
      gpu,
      devices: gpu ? ['Vulkan0'] : [],
      reasonNoGPU: '',
      release: jest.fn().mockResolvedValue(undefined),
      completion: jest.fn(async (_params, callback) => {
        callback?.({token: 'synthetic only'});
        return {text: 'not recorded', tokens_predicted: 8};
      }),
    });
  Platform.OS = 'android';
  (global as any).__E2E__ = true;
  const gpuInfo = NativeHardwareInfo.getGPUInfo as jest.Mock;
  const originalGpuInfo = gpuInfo.getMockImplementation();
  const originalDevices = (
    getBackendDevicesInfo as jest.Mock
  ).getMockImplementation();
  gpuInfo.mockResolvedValue({
    vulkan: {
      loaderAvailable: true,
      available: true,
      devices: [{computeQueue: true, storageBuffer16BitAccess: true}],
    },
  });
  (getBackendDevicesInfo as jest.Mock).mockResolvedValue([
    {backend: 'Vulkan', type: 'igpu', deviceName: 'Vulkan0'},
  ]);
  (RNFS.exists as jest.Mock).mockResolvedValue(true);
  (RNFS.hash as jest.Mock).mockResolvedValue(
    '882e8d2db44dc554fb0ea5077cb7e4bc49e7342a1f0da57901c0802ea21a0863',
  );
  const gpu = makeContext(true);
  const cpu = makeContext(false);
  nativeInit.mockReset().mockResolvedValueOnce(gpu).mockResolvedValueOnce(cpu);
  runInAction(() => {
    modelStore.context = undefined;
    modelStore.engine = undefined;
    modelStore.isContextLoading = false;
    modelStore.benchmarkActive = false;
    modelStore.activeModelId = undefined;
    modelStore.models = [
      {
        ...basicModel,
        id: 'probe-fixture',
        fullPath: '/probe/PocketPal-Gemma3-4B-Q4_K_M-882e8d2d.gguf',
        filename: 'PocketPal-Gemma3-4B-Q4_K_M-882e8d2d.gguf',
        isLocal: true,
        origin: ModelOrigin.LOCAL,
        supportsMultimodal: false,
      },
    ];
  });
  try {
    expect(await runVulkanRecoveryProbe()).toBe(true);
    const reports = (RNFS.writeFile as jest.Mock).mock.calls.filter(call =>
      call[0].endsWith('/vulkan-recovery-result.json'),
    );
    const result = JSON.parse(reports.at(-1)![1]);
    expect(result).toMatchObject({
      state: 'passed',
      packageId: 'com.pocketpalai.vulkan.probe',
      initAttempts: 2,
      gpuCompletions: 1,
      cpuCompletions: 1,
      gpuReleases: 1,
      cpuReleases: 1,
      releaseFailures: 0,
    });
    expect(nativeInit).toHaveBeenCalledTimes(2);
    expect(nativeInit.mock.calls[1][0]).toMatchObject({
      devices: ['CPU'],
      no_gpu_devices: true,
      n_gpu_layers: 0,
      n_ctx: 4096,
      n_batch: 256,
      n_ubatch: 128,
    });
    expect(gpu.release).toHaveBeenCalledTimes(1);
    expect(cpu.release).toHaveBeenCalledTimes(1);
    expect(modelStore.context).toBeUndefined();
    expect(modelStore.engine).toBeUndefined();
    expect(require('llama.rn').initLlama).toBe(nativeInit);
  } finally {
    await modelStore.releaseContext();
    modelStore.setExperimentalVulkanSelection(undefined);
    runInAction(() => {
      modelStore.contextInitParams = settings;
    });
    gpuInfo.mockReset();
    if (originalGpuInfo) gpuInfo.mockImplementation(originalGpuInfo);
    (getBackendDevicesInfo as jest.Mock).mockReset();
    if (originalDevices)
      (getBackendDevicesInfo as jest.Mock).mockImplementation(originalDevices);
    Platform.OS = originalOS;
  }
});
