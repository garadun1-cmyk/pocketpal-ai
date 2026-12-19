/* Read-only registry probe for the exact core extracted from the verified APK.
 * No model/context creation, no JavaScript runtime, no replacement Vulkan loader.
 */
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include "ggml-backend.h"

#define LOAD(name) \
    __typeof__(&name) p_##name = (__typeof__(&name))dlsym(core, #name); \
    if (!p_##name) { fprintf(stderr, "missing symbol: %s\n", #name); return 2; }

int main(int argc, char **argv) {
    if (argc != 2) {
        fprintf(stderr, "usage: backend-probe /task/path/librnllama_v8_2_dotprod_i8mm.so\n");
        return 2;
    }
    void *core = dlopen(argv[1], RTLD_NOW | RTLD_LOCAL);
    if (!core) {
        fprintf(stderr, "core load failed: %s\n", dlerror());
        return 2;
    }
    typedef ggml_backend_reg_t (*reg_fn)(void);
    reg_fn vk_reg = (reg_fn)dlsym(core, "ggml_backend_vk_reg");
    reg_fn cpu_reg = (reg_fn)dlsym(core, "ggml_backend_cpu_reg");
    if (!vk_reg || !cpu_reg) {
        fprintf(stderr, "CPU/Vulkan registration symbols required\n");
        return 2;
    }
    LOAD(ggml_backend_reg_dev_count)
    LOAD(ggml_backend_reg_dev_get)
    LOAD(ggml_backend_dev_get_props)
    ggml_backend_reg_t cpu = cpu_reg();
    printf("cpu_registry_available=%s\n", cpu ? "true" : "false");
    if (!cpu) return 3;
    printf("cpu_device_count=%zu\n", p_ggml_backend_reg_dev_count(cpu));
    fflush(stdout);
    ggml_backend_reg_t vk = vk_reg();
    printf("vulkan_registry_available=%s\n", vk ? "true" : "false");
    if (!vk) return 4;
    size_t count = p_ggml_backend_reg_dev_count(vk);
    printf("vulkan_device_count=%zu\n", count);
    for (size_t i = 0; i < count; ++i) {
        ggml_backend_dev_t dev = p_ggml_backend_reg_dev_get(vk, i);
        if (!dev) return 4;
        struct ggml_backend_dev_props props = {0};
        p_ggml_backend_dev_get_props(dev, &props);
        printf("device[%zu].name=%s\n", i, props.name ? props.name : "");
        printf("device[%zu].description=%s\n", i, props.description ? props.description : "");
        printf("device[%zu].type=%s\n", i,
               props.type == GGML_BACKEND_DEVICE_TYPE_IGPU ? "igpu" :
               props.type == GGML_BACKEND_DEVICE_TYPE_GPU ? "gpu" : "other");
        printf("device[%zu].memory_total=%zu\n", i, props.memory_total);
        printf("device[%zu].memory_free=%zu\n", i, props.memory_free);
        fflush(stdout);
    }
    return count ? 0 : 4;
}
