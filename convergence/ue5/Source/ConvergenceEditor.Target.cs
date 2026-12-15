using UnrealBuildTool;

public class ConvergenceEditorTarget : TargetRules
{
	public ConvergenceEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.V5;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_4;
		ExtraModuleNames.AddRange(new string[] { "Convergence", "ConvergenceShaders" });
	}
}
