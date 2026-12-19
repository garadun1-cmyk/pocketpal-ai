/* One backend per process: compare model logits without holding two models. */
#include <dlfcn.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include "llama.h"
#include "ggml-backend.h"

#define LOAD(name) \
    __typeof__(&name) p_##name = (__typeof__(&name))dlsym(core, #name); \
    if (!p_##name) { fprintf(stderr, "missing symbol: %s\n", #name); return 2; }

int main(int argc, char **argv) {
    if (argc != 6 || (strcmp(argv[2], "CPU") && strcmp(argv[2], "Vulkan0")) ||
        (strcmp(argv[5], "short") && strcmp(argv[5], "long") && strcmp(argv[5], "bench"))) {
        fprintf(stderr, "usage: probe core.so CPU|Vulkan0 model.gguf output short|long|bench\n"); return 2;
    }
    void *core = dlopen(argv[1], RTLD_NOW | RTLD_LOCAL);
    if (!core) { fprintf(stderr, "dlopen: %s\n", dlerror()); return 2; }
    LOAD(llama_backend_init) LOAD(llama_backend_free) LOAD(ggml_backend_dev_by_name)
    LOAD(llama_model_default_params) LOAD(llama_model_load_from_file)
    LOAD(llama_model_free) LOAD(llama_context_default_params)
    LOAD(llama_init_from_model) LOAD(llama_free) LOAD(llama_model_get_vocab)
    LOAD(llama_vocab_n_tokens) LOAD(llama_tokenize) LOAD(llama_batch_get_one)
    LOAD(llama_decode) LOAD(llama_get_logits_ith) LOAD(llama_synchronize)
    LOAD(llama_get_memory) LOAD(llama_memory_clear)
    p_llama_backend_init();
    ggml_backend_dev_t device = p_ggml_backend_dev_by_name(argv[2]);
    if (!device) { fprintf(stderr, "device missing: %s\n", argv[2]); return 3; }
    ggml_backend_dev_t devices[] = {device, NULL};
    struct llama_model_params mp = p_llama_model_default_params();
    mp.devices = devices;
    mp.n_gpu_layers = strcmp(argv[2], "CPU") == 0 ? 0 : -2;
    struct llama_model *model = p_llama_model_load_from_file(argv[3], mp);
    if (!model) { fprintf(stderr, "model load failed\n"); return 4; }
    struct llama_context_params cp = p_llama_context_default_params();
    cp.n_ctx = 4096; cp.n_batch = 256; cp.n_ubatch = 128;
    cp.n_threads = 4; cp.n_threads_batch = 4;
    cp.flash_attn_type = LLAMA_FLASH_ATTN_TYPE_DISABLED;
    struct llama_context *ctx = p_llama_init_from_model(model, cp);
    if (!ctx) { fprintf(stderr, "context init failed\n"); p_llama_model_free(model); return 5; }
    const struct llama_vocab *vocab = p_llama_model_get_vocab(model);
    if (strcmp(argv[5], "bench") == 0) {
        const int32_t n_vocab = p_llama_vocab_n_tokens(vocab);
        if (n_vocab <= 0) return 12;
        srand(1);
        llama_token input[128];
        for (int i = 0; i < 16; ++i) input[i] = rand() % n_vocab;
        if (p_llama_decode(ctx, p_llama_batch_get_one(input, 16)) != 0) return 12;
        p_llama_synchronize(ctx);
        double pp_sum = 0, tg_sum = 0;
        for (int run = 0; run < 3; ++run) {
            for (int i = 0; i < 128; ++i) input[i] = rand() % n_vocab;
            p_llama_memory_clear(p_llama_get_memory(ctx), false);
            struct timespec start, middle, end;
            clock_gettime(CLOCK_MONOTONIC, &start);
            if (p_llama_decode(ctx, p_llama_batch_get_one(input, 128)) != 0) return 12;
            p_llama_synchronize(ctx);
            clock_gettime(CLOCK_MONOTONIC, &middle);
            for (int i = 0; i < 32; ++i) {
                llama_token t = rand() % n_vocab;
                if (p_llama_decode(ctx, p_llama_batch_get_one(&t, 1)) != 0) return 12;
                p_llama_synchronize(ctx);
            }
            clock_gettime(CLOCK_MONOTONIC, &end);
            double pp = (middle.tv_sec - start.tv_sec) + (middle.tv_nsec - start.tv_nsec) / 1e9;
            double tg = (end.tv_sec - middle.tv_sec) + (end.tv_nsec - middle.tv_nsec) / 1e9;
            if (pp <= 0 || tg <= 0) return 12;
            pp_sum += 128.0 / pp; tg_sum += 32.0 / tg;
        }
        printf("benchmark backend=%s pp=128 tg=32 pl=1 nr=3 pp_avg=%.6f tg_avg=%.6f\n", argv[2], pp_sum / 3, tg_sum / 3);
        goto cleanup;
    }
    const char *sentence = "Explain why the sky appears blue in a clear and concise paragraph. ";
    char prompt[2048] = "";
    int repeats = strcmp(argv[5], "long") == 0 ? 16 : 1;
    for (int i = 0; i < repeats; ++i) strcat(prompt, sentence);
    llama_token tokens[256];
    int32_t n = p_llama_tokenize(vocab, prompt, (int32_t)strlen(prompt), tokens, 256, true, false);
    if (strcmp(argv[5], "long") == 0 && n <= 128) {
        fprintf(stderr, "long prompt did not exceed 128 tokens\n"); return 6;
    }
    if (n <= 0 || p_llama_decode(ctx, p_llama_batch_get_one(tokens, n)) != 0) {
        fprintf(stderr, "tokenize or decode failed\n"); return 6;
    }
    float *logits = p_llama_get_logits_ith(ctx, -1);
    int32_t count = p_llama_vocab_n_tokens(vocab), best = -1;
    if (!logits || count <= 0) { fprintf(stderr, "logits missing\n"); return 7; }
    for (int32_t i = 0; i < count; ++i) {
        if (!isfinite(logits[i])) { fprintf(stderr, "nonfinite logit at %d\n", i); return 8; }
        if (best < 0 || logits[i] > logits[best]) best = i;
    }
    FILE *out = fopen(argv[4], "wb");
    if (!out || fwrite(logits, sizeof(float), count, out) != (size_t)count || fclose(out)) {
        fprintf(stderr, "cannot write logits\n"); return 9;
    }
    printf("backend=%s prompt=%s input_tokens=%d vocab=%d top_token=%d top_logit=%.9g\n", argv[2], argv[5], n, count, best, logits[best]);
    /* Greedy continuation is deterministic and checked independently per backend. */
    printf("greedy_tokens=");
    for (int step = 0; step < 8; ++step) {
        llama_token next = best;
        printf("%s%d", step ? "," : "", next);
        if (step == 7) break;
        if (p_llama_decode(ctx, p_llama_batch_get_one(&next, 1)) != 0 ||
            !(logits = p_llama_get_logits_ith(ctx, -1))) {
            fprintf(stderr, "greedy decode failed at step %d\n", step); return 10;
        }
        best = -1;
        for (int32_t i = 0; i < count; ++i) {
            if (!isfinite(logits[i])) { fprintf(stderr, "nonfinite greedy logit\n"); return 11; }
            if (best < 0 || logits[i] > logits[best]) best = i;
        }
    }
    printf("\n");
cleanup:
    /* Distinguish model cleanup from process-global backend teardown. */
    fprintf(stderr, "probe_cleanup: context begin\n");
    p_llama_free(ctx);
    fprintf(stderr, "probe_cleanup: context done; model begin\n");
    p_llama_model_free(model);
    fprintf(stderr, "probe_cleanup: model done; backend begin\n");
    p_llama_backend_free();
    fprintf(stderr, "probe_cleanup: backend done; waiting before main returns\n");
    sleep(3);
    fprintf(stderr, "probe_cleanup: returning from main\n");
    return 0;
}
