export const mockProjectStore = {
  projects: [] as Array<{
    id: string;
    name: string;
    ownerPalId?: string;
    notes: string;
    recall: boolean;
  }>,
  active: undefined as {id: string; name: string} | undefined,
  find: jest.fn((id?: string) =>
    mockProjectStore.projects.find(project => project.id === id),
  ),
  save: jest.fn(async (input: any, id?: string) => ({
    id: id ?? 'new-project',
    ...input,
  })),
  setOwner: jest.fn().mockResolvedValue(undefined),
  remove: jest.fn().mockResolvedValue(undefined),
  contextFor: jest.fn().mockResolvedValue({excerpts: []}),
  searchChats: jest.fn().mockResolvedValue(new Set<string>()),
};
