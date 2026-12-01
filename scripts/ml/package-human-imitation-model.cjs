const { link, mkdir, mkdtemp, readFile, rm, writeFile } = require("node:fs/promises");
const { dirname, join, resolve } = require("node:path");

async function main() {
    if (process.argv.length !== 5) {
        throw new Error("Usage: node scripts/ml/package-human-imitation-model.cjs <p-t-source.json> <action-source.json> <new-output.json>");
    }
    const { packageFrozenHumanImitationModel, HUMAN_IMITATION_MODEL_SHA256 } =
        require("../../dist/server/server/services/humanImitationModel.js");
    const [, , ptPath, aPath, outputPath] = process.argv;
    const [pt, action] = await Promise.all([readFile(ptPath), readFile(aPath)]);
    const bytes = packageFrozenHumanImitationModel(pt, action);
    const output = resolve(outputPath);
    const directory = dirname(output);
    await mkdir(directory, { recursive: true });
    const staging = await mkdtemp(join(directory, ".human-imitation-package-"));
    try {
        const file = join(staging, "model.json");
        await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
        // link succeeds only for an absent destination, including when it is a broken symlink.
        await link(file, output);
    } finally {
        await rm(staging, { recursive: true, force: true });
    }
    process.stdout.write(`${HUMAN_IMITATION_MODEL_SHA256}  ${output}\n`);
}

main().catch(error => {
    process.stderr.write(`[human-imitation-package] ${error.message}\n`);
    process.exitCode = 1;
});
