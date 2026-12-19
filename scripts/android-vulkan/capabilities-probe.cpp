#include "vulkan_capabilities.h"
#include <cstdio>

int main() {
    const auto result = pocketpal_vulkan_capabilities_json();
    std::puts(result.c_str());
    return 0;
}
