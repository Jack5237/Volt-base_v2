#!/usr/bin/env bun
import prompts from "prompts";
import fs from "fs-extra";
import path from "path";
import { cyan, bold, yellow, blue, red, green } from "kleur/colors";

function showBanner() {
  console.log(
    bold(
      cyan(`
  _   __     ____      ___              
 | | / /__  / / /_____/ _ )___ ____ ___ 
 | |/ / _ \\/ / __/___/ _  / _ \`(_-</ -_)
 |___/\\___/_/\\__/   /____/\\_,_/___/\\__/ 
`)
    )
  );
  console.log(blue("  ⚡ Bun-first Discord Bot Starter\n"));
}

async function main() {
  showBanner();

  const response = await prompts([
    {
      type: "text",
      name: "projectName",
      message: "Project name?",
      initial: "my-volt-bot",
    },
    {
      type: "select",
      name: "language",
      message: "Language?",
      choices: [
        { title: "TypeScript", value: "ts" },
        {
          title: "JavaScript (Not supported yet, defaulting to TS)",
          value: "js",
        }, // MVP fallback
      ],
    },
    {
      type: "confirm",
      name: "usePrefix",
      message: "Enable prefix commands?",
      initial: true,
    },
    {
      type: "text",
      name: "prefix",
      message: "Default prefix?",
      initial: "!",
      active: "yes",
      inactive: "no",
    },
    {
      type: "text",
      name: "token",
      message: "Discord Bot Token (optional)?",
    },
  ]);

  if (!response.projectName) return;

  const projectDir = path.resolve(process.cwd(), response.projectName);
  const templateDir = path.resolve(__dirname, "../template");

  if (fs.existsSync(projectDir)) {
    console.error(
      red(`Error: Directory ${response.projectName} already exists.`)
    );
    process.exit(1);
  }

  console.log(cyan(`\nScaffolding project in ${projectDir}...`));

  // 1. Copy template
  try {
    await fs.copy(templateDir, projectDir);
  } catch (err) {
    console.error(red("Failed to copy template files."), err);
    process.exit(1);
  }

  // 2. Configure .env
  const envPath = path.join(projectDir, ".env");
  const envExamplePath = path.join(projectDir, ".env.example");

  let envContent = fs.readFileSync(envExamplePath, "utf-8");
  envContent = envContent.replace(
    "DISCORD_TOKEN=",
    `DISCORD_TOKEN=${response.token || ""}`
  );
  envContent = envContent.replace("PREFIX=!", `PREFIX=${response.prefix}`);

  fs.writeFileSync(envPath, envContent);
  fs.removeSync(envExamplePath);

  // 3. Configure package.json
  const pkgPath = path.join(projectDir, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
  pkg.name = response.projectName;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));

  // 4. Handle Prefix Commands option
  if (!response.usePrefix) {
    fs.removeSync(path.join(projectDir, "bot/prefix"));
    fs.removeSync(path.join(projectDir, "bot/loaders/prefix.loader.ts"));
    fs.removeSync(path.join(projectDir, "bot/events/messageCreate.ts"));

    // We also need to remove the import/call in index.ts
    let indexContent = fs.readFileSync(
      path.join(projectDir, "index.ts"),
      "utf-8"
    );
    indexContent = indexContent.replace(/import.*prefix\.loader.*\n/, "");
    indexContent = indexContent.replace(/await loadPrefixCommands\(\);\n/, "");
    fs.writeFileSync(path.join(projectDir, "index.ts"), indexContent);
  }

  // 5. Success
  console.log(green("\n✅ Project created successfully!"));
  console.log(`\nNext steps:\n`);
  console.log(cyan(`  cd ${response.projectName}`));
  console.log(cyan(`  bun install`));
  console.log(cyan(`  bun run dev`));
}

main().catch(console.error);
