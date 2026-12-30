import {Alert} from 'react-native';
import {connectionTalents} from '../connectionTalents';
import {inspectGitHub, proposeRepositoryEdits} from '../../connections/github';
import {callInstappedBuilder} from '../../connections/instapped';

jest.mock('../../connections/github', () => ({
  inspectGitHub: jest.fn(),
  proposeRepositoryEdits: jest.fn(),
}));
jest.mock('../../connections/instapped', () => ({
  callInstappedBuilder: jest.fn(),
}));

const repo = {fullName: 'me/app', defaultBranch: 'main'};
describe('connected tools', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });
  it('advertises only connected services and permitted builder operations', () => {
    expect(connectionTalents(undefined, undefined)).toEqual([]);
    expect(connectionTalents(undefined, 'read').map(t => t.name)).toEqual([
      'instapped_read',
    ]);
    expect(connectionTalents(undefined, 'write').map(t => t.name)).toEqual([
      'instapped_read',
      'instapped_edit',
    ]);
  });
  it('does not read a repository without user approval', async () => {
    jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_title, _message, buttons) => {
        buttons?.[0].onPress?.();
      });
    const result = await connectionTalents(repo, undefined)[0].execute({
      action: 'tree',
    });
    expect(result.type).toBe('error');
    expect(inspectGitHub).not.toHaveBeenCalled();
  });
  it('reads only the repository selected in Connections', async () => {
    jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_title, _message, buttons) => {
        buttons?.[1].onPress?.();
      });
    (inspectGitHub as jest.Mock).mockResolvedValue('source');
    const result = await connectionTalents(repo, undefined)[0].execute({
      action: 'tree',
      repo: 'other/private',
    });
    expect(result.type).toBe('text');
    expect(inspectGitHub).toHaveBeenCalledWith(repo, 'tree', '', '', 0);
  });
  it('does not write to either service after cancellation', async () => {
    jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_title, _message, buttons) => {
        buttons?.[0].onPress?.();
      });
    const tools = connectionTalents(repo, 'write');
    await tools[1].execute({
      title: 'Fix',
      head: 'a'.repeat(40),
      edits: [{path: 'a.ts', oldText: 'x', newText: 'y'}],
    });
    await tools[3].execute({
      action: 'edit_file',
      project_id: 'prj_example',
      path: 'index.html',
      old_text: 'before',
      new_text: 'after',
    });
    expect(proposeRepositoryEdits).not.toHaveBeenCalled();
    expect(callInstappedBuilder).not.toHaveBeenCalled();
  });
});
