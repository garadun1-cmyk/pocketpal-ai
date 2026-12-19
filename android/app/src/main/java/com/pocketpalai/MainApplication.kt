package com.pocketpal

import android.app.Application
import android.system.Os
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeHost
import com.facebook.react.ReactPackage
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.load
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.defaults.DefaultReactNativeHost
import com.facebook.react.modules.network.NetworkingModule
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.soloader.SoLoader
import com.pocketpal.KeepAwakePackage
import com.pocketpal.HardwareInfoPackage
import com.pocketpal.NavigationBarPackage
import com.pocketpal.download.DownloadPackage
import java.io.File
import java.io.IOException

class MainApplication : Application(), ReactApplication {

  override val reactNativeHost: ReactNativeHost =
      object : DefaultReactNativeHost(this@MainApplication) {
        override fun getPackages(): List<ReactPackage> =
            PackageList(this).packages.apply {
              // Packages that cannot be autolinked yet can be added manually here, for example:
              // add(MyReactNativePackage())
              add(KeepAwakePackage())
              add(HardwareInfoPackage())
              add(DownloadPackage())
              add(NavigationBarPackage())
            }

        override fun getJSMainModuleName(): String = "index"

        // Independent of BuildConfig.DEBUG: releaseE2e is `debuggable=true`
        // for `adb run-as` but must still load the baked bundle, not from
        // a locally-running Metro server.
        override fun getUseDeveloperSupport(): Boolean = BuildConfig.USE_DEV_SUPPORT

        override val isNewArchEnabled: Boolean = BuildConfig.IS_NEW_ARCHITECTURE_ENABLED
        override val isHermesEnabled: Boolean = BuildConfig.IS_HERMES_ENABLED
      }

  override val reactHost: ReactHost
    get() = getDefaultReactHost(applicationContext, reactNativeHost)

  override fun onCreate() {
    super.onCreate()
    if (BuildConfig.DEBUG && BuildConfig.EXPERIMENTAL_VULKAN &&
        BuildConfig.APPLICATION_ID == "com.pocketpalai.vulkan.probe") {
      // The isolated probe has no INTERNET permission. Reject RN startup
      // requests before DNS so existing offline handlers receive an IOException
      // rather than an uncaught SecurityException in OkHttp's dispatcher.
      NetworkingModule.setCustomClientBuilder { builder ->
        builder.addInterceptor {
          android.util.Log.i("PocketPalVulkan", "offline_probe_request_rejected")
          throw IOException("Local Vulkan probe is offline")
        }
      }
    }
    VulkanPrecisionProbe.configureOrdinaryMatmul(
      debug = BuildConfig.DEBUG,
      experimentalVulkan = BuildConfig.EXPERIMENTAL_VULKAN,
      applicationId = BuildConfig.APPLICATION_ID,
      applyPolicy = { Os.setenv(VulkanPrecisionProbe.MUL_MAT_L_ENVIRONMENT_KEY, "1", true) },
      policyPresent = { Os.getenv(VulkanPrecisionProbe.MUL_MAT_L_ENVIRONMENT_KEY) != null },
      log = { android.util.Log.i("PocketPalVulkan", it) },
    )
    // FP16 precision A/B applies only to the isolated debug Probe. Ordinary
    // builds do not read its marker or change GGML_VK_DISABLE_F16.
    VulkanPrecisionProbe.configure(
      debug = BuildConfig.DEBUG,
      experimentalVulkan = BuildConfig.EXPERIMENTAL_VULKAN,
      applicationId = BuildConfig.APPLICATION_ID,
      markerExists = { File(filesDir, VulkanPrecisionProbe.MARKER_FILE).isFile },
      applyOverride = { Os.setenv(VulkanPrecisionProbe.ENVIRONMENT_KEY, "1", true) },
      restoreDefault = { Os.unsetenv(VulkanPrecisionProbe.ENVIRONMENT_KEY) },
      overridePresent = { Os.getenv(VulkanPrecisionProbe.ENVIRONMENT_KEY) != null },
      log = { android.util.Log.i("PocketPalVulkan", it) },
    )
    // A separate kernel-selection axis; the host keeps the FP16 marker absent.
    // Reuse the same exact debug-Probe guard and bounded failure handling.
    VulkanPrecisionProbe.configure(
      debug = BuildConfig.DEBUG,
      experimentalVulkan = BuildConfig.EXPERIMENTAL_VULKAN,
      applicationId = BuildConfig.APPLICATION_ID,
      markerExists = { File(filesDir, VulkanPrecisionProbe.MMVQ_MARKER_FILE).isFile },
      applyOverride = { Os.setenv(VulkanPrecisionProbe.MMVQ_ENVIRONMENT_KEY, "1", true) },
      restoreDefault = { Os.unsetenv(VulkanPrecisionProbe.MMVQ_ENVIRONMENT_KEY) },
      overridePresent = { Os.getenv(VulkanPrecisionProbe.MMVQ_ENVIRONMENT_KEY) != null },
      log = { android.util.Log.i("PocketPalVulkan", it) },
      diagnostic = VulkanPrecisionProbe.MMVQ_DIAGNOSTIC,
      stateName = "disableMmvq",
    )
    VulkanPrecisionProbe.configure(
      debug = BuildConfig.DEBUG,
      experimentalVulkan = BuildConfig.EXPERIMENTAL_VULKAN_COOPMAT,
      applicationId = BuildConfig.APPLICATION_ID,
      markerExists = { File(filesDir, VulkanPrecisionProbe.COOPMAT_MARKER_FILE).isFile },
      applyOverride = { Os.setenv(VulkanPrecisionProbe.COOPMAT_ENVIRONMENT_KEY, "1", true) },
      restoreDefault = { Os.unsetenv(VulkanPrecisionProbe.COOPMAT_ENVIRONMENT_KEY) },
      overridePresent = { Os.getenv(VulkanPrecisionProbe.COOPMAT_ENVIRONMENT_KEY) != null },
      log = { android.util.Log.i("PocketPalVulkan", it) },
      diagnostic = VulkanPrecisionProbe.COOPMAT_DIAGNOSTIC,
      stateName = "disableCoopmat",
    )
    VulkanPrecisionProbe.configure(
      debug = BuildConfig.DEBUG,
      experimentalVulkan = BuildConfig.EXPERIMENTAL_VULKAN,
      applicationId = BuildConfig.APPLICATION_ID,
      markerExists = { File(filesDir, VulkanPrecisionProbe.MUL_MAT_L_MARKER_FILE).isFile },
      applyOverride = { Os.setenv(VulkanPrecisionProbe.MUL_MAT_L_ENVIRONMENT_KEY, "1", true) },
      restoreDefault = { Os.unsetenv(VulkanPrecisionProbe.MUL_MAT_L_ENVIRONMENT_KEY) },
      overridePresent = { Os.getenv(VulkanPrecisionProbe.MUL_MAT_L_ENVIRONMENT_KEY) != null },
      log = { android.util.Log.i("PocketPalVulkan", it) },
      diagnostic = VulkanPrecisionProbe.MUL_MAT_L_DIAGNOSTIC,
      stateName = "disableMulMatL",
    )
    // Enable Adreno large buffer support on Qualcomm A7X/A8X GPUs.
    // The OpenCL backend in llama.rn self-gates on GPU family and the
    // cl_qcom_large_buffer extension — this is a no-op on non-Adreno devices.
    // Must be set before SoLoader.init so the native library picks it up.
    // See: https://github.com/ggml-org/llama.cpp/pull/20997
    Os.setenv("GGML_OPENCL_ADRENO_USE_LARGE_BUFFER", "1", true)
    SoLoader.init(this, OpenSourceMergedSoMapping)
    if (BuildConfig.IS_NEW_ARCHITECTURE_ENABLED) {
      // If you opted-in for the New Architecture, we load the native entry point for this app.
      load()
    }
  }
}
