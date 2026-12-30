import {familiarKeyFor, suggestSpecialist} from '../familiars';

describe('familiarKeyFor', () => {
  it('matches the built-in familiars by name', () => {
    expect(familiarKeyFor({name: ' Vesper ', source: 'local'})).toBe('vesper');
  });

  it('gives custom and catalogue pals no portrait', () => {
    expect(
      familiarKeyFor({name: 'My helper', source: 'local'}),
    ).toBeUndefined();
    expect(familiarKeyFor({name: 'Lyra', source: 'palshub'})).toBeUndefined();
    expect(familiarKeyFor(undefined)).toBeUndefined();
  });
});

describe('suggestSpecialist', () => {
  it.each([
    ['Help me debug this stack trace', 'cinder'],
    ['Analyze my reCast repository', 'cinder'],
    ['My GitHub account is connected', 'cinder'],
    ['Change my instApped builder project', 'cinder'],
    ['Check the failed workflow', 'cinder'],
    ['Write a poem about rain', 'lyra'],
    ['Let us role-play a scene', 'mirren'],
    ['Teach me about tides', 'orison'],
  ])('recommends for "%s"', (message, expected) => {
    expect(suggestSpecialist(message, 'vesper')).toBe(expected);
  });

  it('stays quiet when the specialist is already here', () => {
    expect(suggestSpecialist('debug my python', 'cinder')).toBeUndefined();
  });

  it('stays quiet for ordinary messages and custom pals', () => {
    expect(suggestSpecialist('Plan my week', 'vesper')).toBeUndefined();
    expect(suggestSpecialist('debug my python', undefined)).toBeUndefined();
  });

  it('never hands a text chat to the camera familiar', () => {
    expect(suggestSpecialist('inspect the chart', 'vesper')).toBeUndefined();
  });
});
