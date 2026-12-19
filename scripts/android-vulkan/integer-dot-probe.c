/* Query Vulkan packed integer-dot acceleration without creating a device. */
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <vulkan/vulkan.h>

int main(void) {
    void *lib = dlopen("libvulkan.so", RTLD_NOW | RTLD_LOCAL);
    if (!lib) { fprintf(stderr, "Vulkan loader unavailable\n"); return 1; }
    PFN_vkGetInstanceProcAddr get = (PFN_vkGetInstanceProcAddr)dlsym(lib, "vkGetInstanceProcAddr");
    if (!get) return 2;
    PFN_vkCreateInstance create = (PFN_vkCreateInstance)get(VK_NULL_HANDLE, "vkCreateInstance");
    if (!create) return 2;
    VkApplicationInfo app = {.sType = VK_STRUCTURE_TYPE_APPLICATION_INFO, .apiVersion = VK_API_VERSION_1_3};
    VkInstanceCreateInfo ci = {.sType = VK_STRUCTURE_TYPE_INSTANCE_CREATE_INFO, .pApplicationInfo = &app};
    VkInstance instance = VK_NULL_HANDLE;
    if (create(&ci, NULL, &instance) != VK_SUCCESS) return 3;
    PFN_vkEnumeratePhysicalDevices enumerate = (PFN_vkEnumeratePhysicalDevices)get(instance, "vkEnumeratePhysicalDevices");
    PFN_vkGetPhysicalDeviceProperties2 properties = (PFN_vkGetPhysicalDeviceProperties2)get(instance, "vkGetPhysicalDeviceProperties2");
    PFN_vkDestroyInstance destroy = (PFN_vkDestroyInstance)get(instance, "vkDestroyInstance");
    if (!enumerate || !properties || !destroy) return 4;
    uint32_t count = 0;
    if (enumerate(instance, &count, NULL) != VK_SUCCESS || !count) return 5;
    VkPhysicalDevice *devices = calloc(count, sizeof(*devices));
    if (!devices || enumerate(instance, &count, devices) != VK_SUCCESS) return 5;
    for (uint32_t i = 0; i < count; ++i) {
        VkPhysicalDeviceShaderIntegerDotProductProperties dot = {
            .sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_SHADER_INTEGER_DOT_PRODUCT_PROPERTIES,
        };
        VkPhysicalDeviceProperties2 props = {.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_PROPERTIES_2, .pNext = &dot};
        properties(devices[i], &props);
        printf("device=%s api=%u.%u.%u signed4x8_packed_accelerated=%u unsigned4x8_packed_accelerated=%u mixed4x8_packed_accelerated=%u\n",
               props.properties.deviceName, VK_VERSION_MAJOR(props.properties.apiVersion),
               VK_VERSION_MINOR(props.properties.apiVersion), VK_VERSION_PATCH(props.properties.apiVersion),
               dot.integerDotProduct4x8BitPackedSignedAccelerated,
               dot.integerDotProduct4x8BitPackedUnsignedAccelerated,
               dot.integerDotProduct4x8BitPackedMixedSignednessAccelerated);
    }
    free(devices);
    destroy(instance, NULL);
    dlclose(lib);
    return 0;
}
