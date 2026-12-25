describe('getRulesUrl', () => {
  const load = (base: string) => {
    let url: typeof import('../rulesUrls').getRulesUrl;
    jest.isolateModules(() => {
      jest.doMock('@env', () => ({DEVICE_RULES_BASE_URL: base}));
      url = require('../rulesUrls').getRulesUrl;
    });
    return url!;
  };

  it.each(['android', 'ios'] as const)('names the v2 %s file', platform => {
    expect(load('https://rules.example')(platform)).toBe(
      `https://rules.example/rules.${platform}.v2.json`,
    );
  });

  it('asks for nothing when no host is configured', () => {
    expect(load('')('android')).toBeNull();
  });
});
