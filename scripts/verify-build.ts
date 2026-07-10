/** Verifies the committed CLI artifact matches a clean production build. */

const temporaryDirectory = (await Bun.$`mktemp -d`.text()).trim();
const temporaryCli = `${temporaryDirectory}/cli.js`;

try {
  const build = Bun.spawnSync([
    "bun",
    "build",
    "./bin/create.ts",
    "--outfile",
    temporaryCli,
    "--target",
    "bun",
  ]);

  if (!build.success) {
    process.stderr.write(build.stderr);
    throw new Error(`Temporary CLI build failed with exit code ${build.exitCode}.`);
  }

  const [expected, actual] = await Promise.all([
    Bun.file("bin/cli.js").text(),
    Bun.file(temporaryCli).text(),
  ]);

  if (expected !== actual) {
    throw new Error(
      "bin/cli.js is stale. Run `bun run build`, review the generated artifact, and commit it.",
    );
  }

  console.log("Committed CLI matches a clean production build.");
} finally {
  await Bun.$`rm -rf ${temporaryDirectory}`.quiet();
}
