const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf-8');

const workflow = read('.github/workflows/aster-android-release.yml');
const gradle = read('android/app/build.gradle');
const jobs = Object.fromEntries(
  workflow
    .slice(workflow.indexOf('\njobs:\n') + 7)
    .split(/^(?= {2}[\w-]+:\n)/m)
    .map(body => [body.match(/^\s*([\w-]+):/)[1], body]),
);

describe('Android release signing', () => {
  it('never signs a release build with the debug key', () => {
    const release = gradle.match(/^ {8}release \{[\s\S]*?^ {8}\}/gm);
    expect(release.length).toBeGreaterThanOrEqual(2);
    for (const block of release) {
      expect(block).not.toMatch(/signingConfigs\.debug/);
    }
    expect(gradle).toContain(
      'signingConfig releaseSigningReady ? signingConfigs.release : null',
    );
    expect(gradle).toMatch(
      /ASTER_REQUIRE_RELEASE_SIGNING[\s\S]{0,80}throw new GradleException/,
    );
  });

  it('stops before compiling when any signing input is missing', () => {
    const [, ...steps] = jobs.build.split(/^ {6}- /m);
    expect(steps[0]).toContain('Check signing inputs before compiling');
    expect(steps[0]).toContain('exit 1');
  });

  it('keeps the upload key away from npm, Gradle and repository code', () => {
    const [, ...steps] = jobs.build.split(/^ {6}- /m);
    for (const step of steps.slice(1)) {
      expect(step).not.toContain('ASTER_UPLOAD_');
    }
    expect(jobs.test).not.toContain('secrets.');
    expect(jobs.sign.replace(/#.*/g, '')).not.toMatch(
      /actions\/checkout|yarn |npm |gradlew/,
    );
  });

  it('signs only after the device checks, with the approved certificate', () => {
    expect(jobs.sign).toContain('needs: [build, inspect, test]');
    expect(jobs.sign).toMatch(/"\$actual" != "\$expected"[\s\S]*?exit 1/);
  });

  it('never uploads to Play or publishes crash files in the clear', () => {
    expect(workflow).not.toMatch(/upload_to_play_store|androidpublisher/);
    expect(workflow).not.toMatch(/path: private/);
  });
});

describe('release contents', () => {
  it('builds the patched inference engine from source', () => {
    expect(jobs.build).toContain(
      "ORG_GRADLE_PROJECT_rnllamaBuildFromSource: 'true'",
    );
    expect(jobs.build).toContain('scripts/verify-android-payload.js --aab');
  });

  it('ships without the inherited store gate, so nothing is locked', () => {
    expect(workflow).not.toContain('PLUS_STORE_GATE');
    expect(jobs.build).toContain('verify-plus-gate.sh "$aab" --ungated');
  });

  it('shrinks and renames Java code', () => {
    expect(gradle).toContain('def enableProguardInReleaseBuilds = true');
  });
});
