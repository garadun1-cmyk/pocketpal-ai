import {Platform} from 'react-native';
import DeviceInfo from 'react-native-device-info';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {runInAction} from 'mobx';
import type {initLlama, LlamaContext} from 'llama.rn';

import {modelStore} from '../store';
import {CacheType} from '../utils/types';
import {acquireKeepAwake} from '../utils/keepAwake';

const MARKER = 'VULKAN_RECOVERY_PROBE';
const MODEL = 'PocketPal-Gemma3-4B-Q4_K_M-882e8d2d.gguf';
const MODEL_HASH =
  '882e8d2db44dc554fb0ea5077cb7e4bc49e7342a1f0da57901c0802ea21a0863';
const INJECTED_ERROR = 'RNLLAMA_FATAL_DECODE status=-3';
const DEADLINE_MS = 180_000;

interface ProbeStatus {
  marker: string;
  packageId: string;
  runId: string;
  state: 'running' | 'passed' | 'failed' | 'timed_out';
  phase: string;
  syntheticReportedError: true;
  nativeErrorPropagationTested: false;
  driverFaultTested: false;
  nativeWorkMayStillBeActive: boolean;
  checks: string[];
  initAttempts: number;
  gpuCompletions: number;
  cpuCompletions: number;
  gpuReleases: number;
  cpuReleases: number;
  releaseFailures: number;
  partialEvents: number;
  cpuTokens?: number;
  fallbackReason?: string;
  error?: string;
}

let active = false;

/**
 * E2E sandbox only. Injects a reported error AFTER a real bounded GPU decode,
 * then validates the normal store recovery and a real CPU completion. This is
 * deliberately not a GPU fault or a test of the native throw/bridge boundary.
 * A deadline reports timeout without racing/freeing in-flight native work.
 */
export async function runVulkanRecoveryProbe(): Promise<boolean> {
  if (
    !__E2E__ ||
    Platform.OS !== 'android' ||
    !['com.pocketpalai.e2e', 'com.pocketpalai.vulkan.probe'].includes(
      DeviceInfo.getBundleId(),
    )
  ) {
    throw new Error('requires_isolated_android_e2e');
  }
  if (active) return false;
  if (
    modelStore.context ||
    modelStore.engine ||
    modelStore.isContextLoading ||
    modelStore.isGenerationBusy ||
    modelStore.benchmarkActive
  ) {
    throw new Error('probe_requires_idle_store');
  }
  active = true;
  const status: ProbeStatus = {
    marker: MARKER,
    packageId: DeviceInfo.getBundleId(),
    runId: String(Date.now()),
    state: 'running',
    phase: 'checking_fixture',
    syntheticReportedError: true,
    nativeErrorPropagationTested: false,
    driverFaultTested: false,
    nativeWorkMayStillBeActive: true,
    checks: [],
    initAttempts: 0,
    gpuCompletions: 0,
    cpuCompletions: 0,
    gpuReleases: 0,
    cpuReleases: 0,
    releaseFailures: 0,
    partialEvents: 0,
  };
  const output = `${RNFS.DocumentDirectoryPath}/vulkan-recovery-result.json`;
  let writes = Promise.resolve();
  const publish = () => {
    const json = JSON.stringify(status);
    writes = writes.then(() => RNFS.writeFile(output, json, 'utf8'));
    return writes;
  };
  let timedOut = false;
  const check = (condition: unknown, name: string) => {
    if (!condition) throw new Error(name);
    if (timedOut) throw new Error('probe_deadline_exceeded');
    status.checks.push(name);
  };
  const deadline = setTimeout(() => {
    timedOut = true;
    status.state = 'timed_out';
    status.error = 'probe_deadline_exceeded';
    // Keep active=true until all awaited native work actually settles.
    publish().catch(() => console.warn(MARKER, 'timeout_report_write_failed'));
  }, DEADLINE_MS);
  let releaseKeepAwake: (() => void) | undefined;
  const restorers: (() => void)[] = [];
  const nativeApi = require('llama.rn') as {initLlama: typeof initLlama};
  const originalInit = nativeApi.initLlama;
  const instrumentedInit: typeof initLlama = async (...args) => {
    status.initAttempts++;
    const context = await originalInit(...args);
    const originalCompletion = context.completion;
    const originalRelease = context.release;
    context.completion = async (...completionArgs) => {
      if (context.gpu) {
        status.gpuCompletions++;
        const result = await originalCompletion.apply(context, completionArgs);
        check((result.tokens_predicted ?? 0) > 0, 'real_gpu_tokens');
        throw new Error(INJECTED_ERROR);
      }
      status.cpuCompletions++;
      return originalCompletion.apply(context, completionArgs);
    };
    context.release = async () => {
      if (context.gpu) status.gpuReleases++;
      else status.cpuReleases++;
      try {
        return await originalRelease.call(context);
      } catch (error) {
        status.releaseFailures++;
        throw error;
      }
    };
    restorers.push(() => {
      context.completion = originalCompletion;
      context.release = originalRelease;
    });
    return context;
  };
  try {
    releaseKeepAwake = acquireKeepAwake();
    await publish();
    const path = `${RNFS.DocumentDirectoryPath}/${MODEL}`;
    check(await RNFS.exists(path), 'fixture_exists');
    check(
      (await RNFS.hash(path, 'sha256')).toLowerCase() === MODEL_HASH,
      'fixture_hash',
    );
    if (!modelStore.models.some(model => model.fullPath === path)) {
      await modelStore.addLocalModel(path);
    }
    const model = modelStore.models.find(item => item.fullPath === path);
    check(model, 'fixture_registered');
    if (!model) throw new Error('fixture_registered');
    runInAction(() => {
      modelStore.contextInitParams = {
        ...modelStore.contextInitParams,
        n_ctx: 4096,
        n_batch: 256,
        n_ubatch: 128,
        n_threads: 8,
        flash_attn: false,
        flash_attn_type: 'off',
        cache_type_k: CacheType.F16,
        cache_type_v: CacheType.F16,
        speculativeEnabled: false,
        selectedDraftModelId: undefined,
      };
    });
    modelStore.setExperimentalVulkanSelection({
      backend: 'vulkan',
      layers: 'all',
    });
    check(
      Object.getOwnPropertyDescriptor(nativeApi, 'initLlama')?.writable,
      'native_boundary_instrumentable',
    );
    nativeApi.initLlama = instrumentedInit;
    status.phase = 'loading_vulkan';
    await publish();
    await modelStore.initContext(model);
    // initContext/recovery mutate the store across await; TS retains the
    // initial idle-guard narrowing otherwise. Re-read its declared type.
    const gpu = modelStore.context as LlamaContext | undefined;
    check(
      gpu?.gpu && gpu.devices?.includes('Vulkan0'),
      'actual_vulkan_context',
    );
    check(status.initAttempts === 1, 'single_gpu_init');
    check(
      !modelStore.lastVulkanFallbackReason,
      'initial_load_without_fallback',
    );

    const params = {
      prompt: 'The first three positive integers are',
      n_predict: 8,
      temperature: 0,
      seed: 42,
    };
    status.phase = 'gpu_completion';
    await publish();
    const lease = await modelStore.acquireGeneration();
    if (!lease) throw new Error('gpu_lease_granted');
    try {
      check(true, 'gpu_lease_granted');
      let reported = false;
      try {
        await lease.engine.completion(params, () => {
          status.partialEvents++;
        });
      } catch (error) {
        reported = error instanceof Error && error.message === INJECTED_ERROR;
      }
      check(reported, 'synthetic_error_reaches_caller');
      check(status.partialEvents > 0, 'partial_output_observed');
      // Let a wrongly eager recovery run before testing lease ownership.
      await Promise.resolve();
      check(status.gpuReleases === 0, 'no_release_before_lease_end');
      check(status.initAttempts === 1, 'no_retry_before_lease_end');
    } finally {
      lease.end();
    }
    status.phase = 'waiting_recovery';
    await publish();
    // acquireGeneration waits for the existing context mutex (including recovery).
    const cpuLease = await modelStore.acquireGeneration();
    if (!cpuLease) throw new Error('cpu_lease_granted');
    try {
      check(true, 'cpu_lease_granted');
      const cpu = modelStore.context as LlamaContext | undefined;
      const settings = modelStore.activeContextSettings;
      check(
        cpu && cpu !== gpu && !cpu.gpu && !cpu.devices?.includes('Vulkan0'),
        'actual_cpu_context',
      );
      check(
        settings?.no_gpu_devices &&
          settings.n_gpu_layers === 0 &&
          settings.devices?.[0] === 'CPU',
        'explicit_cpu_params',
      );
      check(
        settings?.n_ctx === 4096 &&
          settings.n_batch === 256 &&
          settings.n_ubatch === 128 &&
          settings.flash_attn_type === 'off' &&
          settings.cache_type_k === CacheType.F16 &&
          settings.cache_type_v === CacheType.F16,
        'config_preserved',
      );
      check(modelStore.activeModelId === model.id, 'model_preserved');
      status.fallbackReason = modelStore.lastVulkanFallbackReason ?? undefined;
      check(
        status.fallbackReason ===
          `vulkan_context_decode_failed: ${INJECTED_ERROR}`,
        'fallback_reason_preserved',
      );
      check(
        status.initAttempts === 2 && status.gpuReleases === 1,
        'one_cpu_replacement',
      );
      check(
        status.gpuCompletions === 1 && status.cpuCompletions === 0,
        'partial_request_not_replayed',
      );
      status.phase = 'cpu_completion';
      await publish();
      const result = await cpuLease.engine.completion(params);
      status.cpuTokens = result.tokens_predicted;
      check(
        (status.cpuTokens ?? 0) > 0 && status.cpuCompletions === 1,
        'real_cpu_tokens',
      );
    } finally {
      cpuLease.end();
    }
  } catch (error) {
    status.state = timedOut ? 'timed_out' : 'failed';
    status.error =
      error instanceof Error
        ? error.message.slice(0, 250)
        : 'unknown_probe_error';
  } finally {
    status.phase = 'cleanup';
    try {
      await modelStore.releaseContext();
      check(!modelStore.context && !modelStore.engine, 'context_released');
      check(status.releaseFailures === 0, 'native_release_succeeded');
    } catch {
      status.state = timedOut ? 'timed_out' : 'failed';
      status.error = timedOut
        ? 'probe_deadline_exceeded'
        : (status.error ?? 'cleanup_failed');
    }
    for (const restore of restorers) restore();
    if (nativeApi.initLlama === instrumentedInit)
      nativeApi.initLlama = originalInit;
    releaseKeepAwake?.();
    clearTimeout(deadline);
    status.nativeWorkMayStillBeActive = false;
    status.phase = 'done';
    if (status.state === 'running') status.state = 'passed';
    try {
      await publish();
    } finally {
      active = false;
    }
  }
  return status.state === 'passed';
}
