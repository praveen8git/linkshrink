
/// <reference lib="deno.ns" />
import { join, dirname, fromFileUrl } from "std/path/mod.ts";

const BROWSERS = ["chrome", "firefox"];
const ENVS = ["local", "prod"];
const ARGS = Deno.args;

// Resolve paths relative to this script
const __dirname = dirname(fromFileUrl(import.meta.url));
const EXTENSION_ROOT = join(__dirname, "..");


function printUsage() {
  console.log(`
Usage: deno run --allow-read --allow-write scripts/build-extension.ts <browser> <env>

Arguments:
  browser    chrome | firefox | all
  env        local | prod

Examples:
  deno run --allow-read --allow-write scripts/build-extension.ts chrome local
  deno run --allow-read --allow-write scripts/build-extension.ts firefox prod
  deno run --allow-read --allow-write scripts/build-extension.ts all prod
`);
}

if (ARGS.length !== 2) {
  console.error("Error: Invalid number of arguments.");
  printUsage();
  Deno.exit(1);
}

const [targetBrowser, targetEnv] = ARGS;

if (targetBrowser !== "all" && !BROWSERS.includes(targetBrowser)) {
  console.error(`Error: Unknown browser '${targetBrowser}'. Supported: ${BROWSERS.join(", ")}`);
  Deno.exit(1);
}

if (!ENVS.includes(targetEnv)) {
  console.error(`Error: Unknown environment '${targetEnv}'. Supported: ${ENVS.join(", ")}`);
  Deno.exit(1);
}

// --- Helpers ---

async function ensureDir(path: string) {
  try {
    await Deno.mkdir(path, { recursive: true });
  } catch (e) {
    if (e instanceof Deno.errors.AlreadyExists) return;
    throw e;
  }
}

async function emptyDir(path: string) {
    try {
        await Deno.remove(path, { recursive: true });
    } catch (error) {
        if (!(error instanceof Deno.errors.NotFound)) {
            throw error;
        }
    }
    await ensureDir(path);
}


async function copyDir(src: string, dest: string, exclude: string[] = []) {
  await ensureDir(dest);
  for await (const entry of Deno.readDir(src)) {
    if (exclude.includes(entry.name)) continue;
    const srcPath = `${src}/${entry.name}`;
    const destPath = `${dest}/${entry.name}`;
    if (entry.isDirectory) {
      await copyDir(srcPath, destPath, exclude);
    } else {
      await Deno.copyFile(srcPath, destPath);
    }
  }
}

// deno-lint-ignore no-explicit-any
function deepMerge(target: any, source: any): any {
  const output = { ...target };
  if (isObject(target) && isObject(source)) {
    Object.keys(source).forEach((key) => {
      if (isObject(source[key])) {
        if (!(key in target)) {
          Object.assign(output, { [key]: source[key] });
        } else {
          output[key] = deepMerge(target[key], source[key]);
        }
      } else if (Array.isArray(source[key])) {
         if (Array.isArray(target[key])) {
             // Union of arrays
             output[key] = Array.from(new Set([...target[key], ...source[key]]));
         } else {
             output[key] = source[key];
         }
      } else {
        Object.assign(output, { [key]: source[key] });
      }
    });
  }
  return output;
}

// deno-lint-ignore no-explicit-any
function isObject(item: any) {
  return (item && typeof item === 'object' && !Array.isArray(item));
}

// --- Build Logic ---

async function buildExtension(browser: string, env: string) {
  console.log(`\n📦 Building for ${browser} (${env})...`);

  // Paths relative to extension root
  const distDir = join(EXTENSION_ROOT, "dist", browser);
  const manifestDir = join(EXTENSION_ROOT, "manifest");
  const libDir = join(EXTENSION_ROOT, "lib");
  
  try {
    // 1. Clean dist
    await emptyDir(distDir);

    // 2. Config & Manifest Preparation
    // Read config first to get API URL
    const configTemplate = await Deno.readTextFile(join(libDir, "config.ts"));
    const configEnvContent = await Deno.readTextFile(join(libDir, `config.${env}.ts`));
    const match = configEnvContent.match(/API_BASE_URL\s*=\s*["']([^"']+)["']/);
    
    if (!match) {
        throw new Error(`Could not find API_BASE_URL in lib/config.${env}.ts`);
    }
    const apiBaseUrl = match[1];

    // Manifest Generation
    const baseManifestStr = await Deno.readTextFile(join(manifestDir, "base.json"));
    const browserManifestStr = await Deno.readTextFile(join(manifestDir, `${browser}.json`));
    const baseManifest = JSON.parse(baseManifestStr);
    const browserManifest = JSON.parse(browserManifestStr);

    const finalManifest = deepMerge(baseManifest, browserManifest);
    
    // Inject API permissions (Single Source of Truth)
    if (!finalManifest.host_permissions) finalManifest.host_permissions = [];
    
    // Construct permission string (e.g. Ensure it ends with /*)
    // Basic heuristic: simple append if not present. 
    // If apiBaseUrl is "https://api.example.com", we want "https://api.example.com/*"
    const permissionUrl = apiBaseUrl.endsWith("/") ? `${apiBaseUrl}*` : `${apiBaseUrl}/*`;
    
    if (!finalManifest.host_permissions.includes(permissionUrl)) {
        finalManifest.host_permissions.push(permissionUrl);
    }

    // For local dev, we might still want generalized localhost access if the config uses a specific port
    // but we want to allow others? 
    // Actually, sticking to the "Config is Truth" philosophy is cleaner.
    // If config says localhost:8000, we allow localhost:8000. 
    // If user needs localhost:3000, they should change config or add to base.json.
    // So we REMOVE the extra manual localhost injection block to rely purely on config + base.json.

    await Deno.writeTextFile(
      join(distDir, "manifest.json"),
      JSON.stringify(finalManifest, null, 2)
    );
    
    // 3. Config Injection
    const finalConfig = configTemplate.replace("__API_BASE_URL__", apiBaseUrl);
    
    // Write to dist
    await ensureDir(join(distDir, "lib"));
    await Deno.writeTextFile(join(distDir, "lib", "config.js"), finalConfig);
    
    // 4. Copy Files
    // background/
    await copyDir(join(EXTENSION_ROOT, "background"), join(distDir, "background"));
    
    // lib/ (excluding source configs)
    await copyDir(libDir, join(distDir, "lib"), ["config.ts", "config.local.ts", "config.prod.ts"]);
    
    // icons/
    await copyDir(join(EXTENSION_ROOT, "icons"), join(distDir, "icons"));
    
    // offscreen/
    await copyDir(join(EXTENSION_ROOT, "offscreen"), join(distDir, "offscreen"));
    
    // 5. Safety Checks
    if (env === "prod") {
        if (JSON.stringify(finalManifest).includes("localhost") || 
            JSON.stringify(finalManifest).includes("127.0.0.1")) {
            throw new Error("🚨 SECURITY CHECK FAILED: Production build contains localhost permissions!");
        }
        
        if (finalConfig.includes("localhost") || finalConfig.includes("127.0.0.1")) {
             throw new Error("🚨 SECURITY CHECK FAILED: Production config contains localhost!");
        }
    }
    
    console.log(`✅ Success: ${browser} (${env}) build created at ${distDir}`);

  } catch (err) {
    console.error(`❌ Failed to build ${browser}:`, err);
    Deno.exit(1);
  }
}

async function main() {
    // Determine target browsers
    const browsersToBuild = targetBrowser === "all" ? BROWSERS : [targetBrowser];
    
    for (const browser of browsersToBuild) {
        await buildExtension(browser, targetEnv);
    }
}

if (import.meta.main) {
  try {
      await main();
  } catch (e) {
      console.error(e);
      Deno.exit(1);
  }
}
