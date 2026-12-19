/* Small direct ggml backend computation against the APK's exact core.
 * Each backend evaluates ADD(MUL_MAT(identity, B), C), without a scheduler:
 * a successful Vulkan run cannot silently fall back to the CPU backend.
 */
#include <dlfcn.h>
#include <math.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include "ggml.h"
#include "ggml-alloc.h"
#include "ggml-backend.h"
#include "ggml-cpu.h"
#include "ggml-vulkan.h"

#define LOAD(name) \
    __typeof__(&name) p_##name = (__typeof__(&name))dlsym(core, #name); \
    if (!p_##name) { fprintf(stderr, "missing symbol: %s\n", #name); return 2; }

int main(int argc, char **argv) {
    if (argc != 2) { fprintf(stderr, "usage: compute-probe /path/to/core.so\n"); return 2; }
    void *core = dlopen(argv[1], RTLD_NOW | RTLD_LOCAL);
    if (!core) { fprintf(stderr, "dlopen: %s\n", dlerror()); return 2; }
    LOAD(ggml_backend_vk_init) LOAD(ggml_backend_cpu_init) LOAD(ggml_backend_free)
    LOAD(ggml_init) LOAD(ggml_free) LOAD(ggml_new_tensor_2d) LOAD(ggml_mul_mat)
    LOAD(ggml_add) LOAD(ggml_new_graph) LOAD(ggml_build_forward_expand)
    LOAD(ggml_backend_alloc_ctx_tensors) LOAD(ggml_backend_buffer_free)
    LOAD(ggml_backend_tensor_set) LOAD(ggml_backend_tensor_get)
    LOAD(ggml_backend_supports_op) LOAD(ggml_backend_graph_compute)
    enum { N = 16, COUNT = N * N };
    float a[COUNT], b[COUNT], c[COUNT], cpu[COUNT], gpu[COUNT];
    for (int col = 0; col < N; ++col) for (int row = 0; row < N; ++row) {
        int i = col * N + row;
        a[i] = col == row ? 1.0f : 0.0f;
        b[i] = (float)((i % 17) - 8);
        c[i] = (float)((i % 7) - 3);
    }
    for (int pass = 0; pass < 2; ++pass) {
        const char *name = pass ? "Vulkan0" : "CPU";
        ggml_backend_t backend = pass ? p_ggml_backend_vk_init(0) : p_ggml_backend_cpu_init();
        if (!backend) { fprintf(stderr, "%s backend init failed\n", name); return 3; }
        struct ggml_init_params params = { .mem_size = 4 * 1024 * 1024, .mem_buffer = NULL, .no_alloc = true };
        struct ggml_context *ctx = p_ggml_init(params);
        if (!ctx) { fprintf(stderr, "%s ggml context failed\n", name); return 3; }
        struct ggml_tensor *ta = p_ggml_new_tensor_2d(ctx, GGML_TYPE_F32, N, N);
        struct ggml_tensor *tb = p_ggml_new_tensor_2d(ctx, GGML_TYPE_F32, N, N);
        struct ggml_tensor *tc = p_ggml_new_tensor_2d(ctx, GGML_TYPE_F32, N, N);
        struct ggml_tensor *mat = p_ggml_mul_mat(ctx, ta, tb);
        struct ggml_tensor *out = p_ggml_add(ctx, mat, tc);
        if (!p_ggml_backend_supports_op(backend, mat) || !p_ggml_backend_supports_op(backend, out)) {
            fprintf(stderr, "%s does not support requested operations\n", name); return 4;
        }
        struct ggml_cgraph *graph = p_ggml_new_graph(ctx);
        p_ggml_build_forward_expand(graph, out);
        ggml_backend_buffer_t buffer = p_ggml_backend_alloc_ctx_tensors(ctx, backend);
        if (!buffer) { fprintf(stderr, "%s allocation failed\n", name); return 5; }
        p_ggml_backend_tensor_set(ta, a, 0, sizeof(a));
        p_ggml_backend_tensor_set(tb, b, 0, sizeof(b));
        p_ggml_backend_tensor_set(tc, c, 0, sizeof(c));
        enum ggml_status status = p_ggml_backend_graph_compute(backend, graph);
        if (status != GGML_STATUS_SUCCESS) { fprintf(stderr, "%s compute status %d\n", name, status); return 6; }
        float *result = pass ? gpu : cpu;
        p_ggml_backend_tensor_get(out, result, 0, sizeof(cpu));
        int mismatches = 0;
        float max_error = 0.0f;
        for (int i = 0; i < COUNT; ++i) {
            float expected = b[i] + c[i];
            float error = fabsf(result[i] - expected);
            if (!isfinite(result[i]) || error > 1e-5f) ++mismatches;
            if (error > max_error) max_error = error;
        }
        printf("backend=%s ops=MUL_MAT,ADD type=F32 dims=%dx%d values=%d mismatches=%d max_error=%g\n", name, N, N, COUNT, mismatches, (double)max_error);
        fflush(stdout);
        p_ggml_backend_buffer_free(buffer);
        p_ggml_free(ctx);
        p_ggml_backend_free(backend);
        if (mismatches) return 7;
    }
    for (int i = 0; i < COUNT; ++i) if (fabsf(cpu[i] - gpu[i]) > 1e-5f) return 8;
    printf("cpu_vulkan_comparison=PASS\n");
    dlclose(core);
    return 0;
}
