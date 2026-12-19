import {
  BENCH_LOG_RE,
  deriveEffectiveBackend,
  deriveLogSignals,
  emptyLogSignals,
  requestSatisfiedBy,
  type EffectiveBackend,
} from '../logSignals';

describe('Vulkan benchmark evidence', () => {
  it.each([
    [8, 'cpu+vulkan-partial'],
    [35, 'vulkan'],
    [0, 'cpu'],
  ] as const)(
    'classifies %i/35 from weight/offload evidence as %s',
    (layers, expected) => {
      const lines = [
        'load_tensors: CPU model buffer size = 15.00 MiB',
        'load_tensors: Vulkan0 model buffer size = 2380.00 MiB',
        `load_tensors: offloaded ${layers}/35 layers to GPU`,
        'llama_kv_cache: Vulkan0 KV buffer size = 200.50 MiB',
        'llama_context: Vulkan0 compute buffer size = 100.25 MiB',
      ];
      expect(lines.every(line => BENCH_LOG_RE.test(line))).toBe(true);
      const signals = deriveLogSignals(lines);
      expect(signals.offloaded_layers).toBe(layers);
      expect(signals.total_layers).toBe(35);
      expect(signals.memory_buffers.weights_mib.Vulkan0).toBe(2380);
      expect(signals.memory_buffers.total_mib).toBe(2695.75);
      expect(deriveEffectiveBackend(signals)).toBe(expected);
    },
  );

  it('does not infer active Vulkan from registry/device enumeration alone', () => {
    const signals = deriveLogSignals([
      'ggml_vulkan: 0 = Mali-G925-Immortalis MC11',
      'using device Vulkan0 (Mali-G925-Immortalis MC11)',
    ]);
    expect(requestSatisfiedBy('vulkan', deriveEffectiveBackend(signals))).toBe(
      false,
    );
    expect(emptyLogSignals().offloaded_layers).toBeNull();
  });

  it.each([
    'cpu',
    'opencl',
    'cpu+opencl-partial',
    'metal',
    'cpu+metal-partial',
    'hexagon',
    'cpu+hexagon-partial',
    'unknown',
  ] as EffectiveBackend[])('rejects %s for a requested Vulkan cell', actual => {
    expect(requestSatisfiedBy('vulkan', actual)).toBe(false);
  });

  it.each(['vulkan', 'cpu+vulkan-partial'] as const)(
    'matches explicit Vulkan %s, but not another requested GPU backend',
    actual => {
      expect(requestSatisfiedBy('vulkan', actual)).toBe(true);
      for (const requested of ['cpu', 'gpu', 'hexagon'] as const) {
        expect(requestSatisfiedBy(requested, actual)).toBe(false);
      }
    },
  );
});
