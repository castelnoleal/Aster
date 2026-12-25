import axios from 'axios';
import DeviceInfo from 'react-native-device-info';

import {urls} from '../config';
import {checkConnectivity, NetworkError, ServerError} from '../utils';

type FeedbackData = {
  useCase: string;
  featureRequests: string;
  generalFeedback: string;
  usageFrequency: string;
};

export type ContentReportData = {
  category: string;
  description: string;
  includeModelInfo: boolean;
  modelId?: string;
  modelOid?: string;
  isContentReport: true;
};

export type ModelLoadErrorReportData = {
  reportType: 'model-load-error';
  version: 1; // Schema version for future compatibility
  // Error details
  errorMessage: string;
  // Model info (user can opt out)
  modelInfo?: {
    name?: string;
    id?: string;
    url?: string;
    size?: number;
  };
  // Context init parameters - passed as-is from llama.rn ContextParams
  contextParams?: Record<string, unknown>;
  // Device info (user can opt out)
  deviceInfo?: {
    model?: string;
    systemName?: string;
    systemVersion?: string;
    totalMemory?: number;
    cpuArch?: string[];
    isEmulator?: boolean;
  };
  // User feedback
  additionalInfo?: string;
};

// The report service keeps at most this much text per message.
const MAX_REPORT_LENGTH = 2000;

/**
 * Sends something the user chose to report to the publisher. Runs only after a
 * tap on Submit and carries no account, install or advertising identifier.
 */
async function sendReport(
  kind: 'bug' | 'idea' | 'other',
  lines: Array<string | undefined>,
): Promise<{message: string}> {
  if (!(await checkConnectivity())) {
    throw new NetworkError(
      'No internet connection. Please connect to the internet and try again.',
    );
  }
  try {
    await axios.post(
      urls.report(),
      {
        kind,
        message: lines.filter(Boolean).join('\n').slice(0, MAX_REPORT_LENGTH),
        context: {
          edition: 'aster',
          appVersion: `${DeviceInfo.getVersion()} (${DeviceInfo.getBuildNumber()})`,
        },
      },
      {headers: {'Content-Type': 'application/json'}, timeout: 10000},
    );
    return {message: 'Report received'};
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      throw new ServerError(
        error.response.data?.error ||
          `Report service returned ${error.response.status}. Please try again later.`,
      );
    }
    throw new NetworkError(
      'Network error. Please check your internet connection and try again.',
    );
  }
}

const labelled = (label: string, value: unknown): string | undefined =>
  value === undefined || value === '' ? undefined : `${label}: ${value}`;

/** Flags AI output. The model is named only when the user includes it. */
export const submitContentReport = (report: ContentReportData) =>
  sendReport('other', [
    `[Aster content report] ${report.category}`,
    report.description,
    report.includeModelInfo ? labelled('Model', report.modelId) : undefined,
    report.includeModelInfo ? labelled('File', report.modelOid) : undefined,
  ]);

export const submitFeedback = (feedback: FeedbackData) =>
  sendReport('idea', [
    '[Aster feedback]',
    labelled('Use', feedback.useCase),
    labelled('Requests', feedback.featureRequests),
    labelled('Feedback', feedback.generalFeedback),
    labelled('How often', feedback.usageFrequency),
  ]);

/** Sends only the sections the user left switched on. */
export const submitModelLoadErrorReport = (report: ModelLoadErrorReportData) =>
  sendReport('bug', [
    '[Aster model load error]',
    report.errorMessage,
    labelled('Note', report.additionalInfo),
    report.modelInfo && labelled('Model', JSON.stringify(report.modelInfo)),
    report.deviceInfo && labelled('Device', JSON.stringify(report.deviceInfo)),
    report.contextParams &&
      labelled('Settings', JSON.stringify(report.contextParams)),
  ]);
