using UnrealBuildTool;

// Tiny module loaded at PostConfigInit so the project's Shaders/ folder can be mapped
// to the virtual path "/Convergence" before shader compilation starts.
public class ConvergenceShaders : ModuleRules
{
	public ConvergenceShaders(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PublicDependencyModuleNames.AddRange(new string[] { "Core" });
		PrivateDependencyModuleNames.AddRange(new string[] { "RenderCore", "Projects" });
	}
}
