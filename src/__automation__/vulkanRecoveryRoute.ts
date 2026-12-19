/** Exact, argument-free E2E route; no external model paths or prompts. */
export function isVulkanRecoveryUrl(url: string | null | undefined): boolean {
  return url === 'pocketpal://e2e/vulkan-recovery';
}
