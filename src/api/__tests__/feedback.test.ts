import axios from 'axios';
import DeviceInfo from 'react-native-device-info';

import {
  submitContentReport,
  submitFeedback,
  submitModelLoadErrorReport,
} from '../feedback';
import {urls} from '../../config';
import * as utils from '../../utils';

jest.mock('axios');
jest.mock('react-native-device-info');
jest.mock('../../utils', () => ({
  ...jest.requireActual('../../utils'),
  checkConnectivity: jest.fn(),
}));

const mockedAxios = axios as jest.Mocked<typeof axios>;
const checkConnectivity = utils.checkConnectivity as jest.Mock;
const lastBody = () =>
  mockedAxios.post.mock.calls[0][1] as {kind: string; message: string};

const report = {
  category: 'hate',
  description: 'Test report description',
  includeModelInfo: true,
  modelId: 'test-model-id',
  modelOid: 'test-model-oid',
  isContentReport: true as const,
};

beforeEach(() => {
  jest.clearAllMocks();
  checkConnectivity.mockResolvedValue(true);
  (DeviceInfo.getVersion as jest.Mock).mockReturnValue('1.0.0');
  (DeviceInfo.getBuildNumber as jest.Mock).mockReturnValue('100');
  mockedAxios.post.mockResolvedValue({data: {ok: true}});
  mockedAxios.isAxiosError.mockImplementation(
    (error: any) => error?.isAxiosError === true,
  );
});

describe('content reports', () => {
  it('sends only the report, with no install identifier', async () => {
    await expect(submitContentReport(report)).resolves.toEqual({
      message: 'Report received',
    });
    expect(mockedAxios.post.mock.calls[0][0]).toBe(urls.report());
    expect(lastBody()).toEqual({
      kind: 'other',
      message:
        '[Aster content report] hate\nTest report description\nModel: test-model-id\nFile: test-model-oid',
      context: {edition: 'aster', appVersion: '1.0.0 (100)'},
    });
  });

  it('leaves the model out unless the user includes it', async () => {
    await submitContentReport({...report, includeModelInfo: false});
    expect(lastBody().message).not.toContain('test-model');
  });
});

describe('feedback and model errors', () => {
  it('sends the answers that were filled in', async () => {
    await submitFeedback({
      useCase: 'Study',
      featureRequests: '',
      generalFeedback: 'Nice',
      usageFrequency: 'daily',
    });
    expect(lastBody().message).toBe(
      '[Aster feedback]\nUse: Study\nFeedback: Nice\nHow often: daily',
    );
  });

  it('omits model and device details the user switched off', async () => {
    await submitModelLoadErrorReport({
      reportType: 'model-load-error',
      version: 1,
      errorMessage: 'Out of memory',
    });
    expect(lastBody()).toMatchObject({
      kind: 'bug',
      message: '[Aster model load error]\nOut of memory',
    });
  });

  it('keeps the error when attached settings are long', async () => {
    await submitModelLoadErrorReport({
      reportType: 'model-load-error',
      version: 1,
      errorMessage: 'Out of memory',
      contextParams: {blob: 'x'.repeat(5000)},
    });
    expect(lastBody().message).toHaveLength(2000);
    expect(lastBody().message).toContain('Out of memory');
  });
});

describe('when a report cannot be sent', () => {
  it('says so offline without sending', async () => {
    checkConnectivity.mockResolvedValue(false);
    await expect(submitContentReport(report)).rejects.toThrow(
      'No internet connection',
    );
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('shows the reason the service gives', async () => {
    mockedAxios.post.mockRejectedValue({
      isAxiosError: true,
      response: {status: 429, data: {error: 'Too many reports'}},
    });
    await expect(submitContentReport(report)).rejects.toThrow(
      'Too many reports',
    );
  });

  it('reports a dropped connection as a network error', async () => {
    mockedAxios.post.mockRejectedValue({isAxiosError: true});
    await expect(submitContentReport(report)).rejects.toThrow('Network error');
  });
});
