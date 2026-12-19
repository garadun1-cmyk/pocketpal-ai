import groovy.json.JsonOutput
import groovy.json.JsonSlurper
import org.gradle.api.GradleException

// Evaluate the actual guard, without applying plugins or starting a build.
// Gradle's own pinned Groovy/runtime jars supply the language and exception.
class ProbeProject {
    Map properties
    Object findProperty(String name) { properties[name] }
}

def source = new File(args[0]).getText('UTF-8')
def start = source.indexOf('def vulkanExperiment =')
def end = source.indexOf('// Add the Google Services plugin', start)
assert start >= 0 && end > start: 'Cannot identify the real build guard'
def fragment = 'import org.gradle.api.GradleException\n' + source.substring(start, end)
def cases = new JsonSlurper().parse(new File(args[1]), 'UTF-8')
def e2e = System.getenv('E2E_BUILD') == 'true'
def results = cases.findAll { it.e2e == e2e }.collect { entry ->
    def binding = new Binding([
        project: new ProbeProject(properties: [
            rnllamaVulkan: entry.vulkan ? 'true' : 'false',
            rnllamaVulkanLocalProbe: entry.localProbe ? 'true' : 'false',
            rnllamaVulkanPrecisionUnitTest: entry.precisionUnit ? 'true' : 'false',
            rnllamaVulkanCooperativeMatrix: entry.cooperativeMatrix ? 'true' : 'false',
            reactNativeArchitectures: entry.abi,
        ]),
        gradle: [startParameter: [taskNames: entry.tasks]],
    ])
    boolean accepted = false
    String reason = null
    try {
        new GroovyShell(binding).evaluate(fragment)
        accepted = true
    } catch (GradleException rejected) {
        reason = rejected.message
    }
    [id: entry.id, accepted: accepted, expected: entry.accepted,
        passed: accepted == entry.accepted, reason: reason]
}
assert !results.empty: 'No guard cases selected'
println JsonOutput.toJson(results)
if (results.any { !it.passed }) System.exit(1)
