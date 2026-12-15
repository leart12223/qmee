#include "ConvergenceShaders.h"

#include "Misc/Paths.h"
#include "Modules/ModuleManager.h"
#include "ShaderCore.h"

void FConvergenceShadersModule::StartupModule()
{
	// Material Custom nodes can then use:  #include "/Convergence/ToonLighting.ush"
	const FString ShaderDir = FPaths::Combine(FPaths::ProjectDir(), TEXT("Shaders"));
	if (!AllShaderSourceDirectoryMappings().Contains(TEXT("/Convergence")))
	{
		AddShaderSourceDirectoryMapping(TEXT("/Convergence"), ShaderDir);
	}
}

IMPLEMENT_MODULE(FConvergenceShadersModule, ConvergenceShaders)
