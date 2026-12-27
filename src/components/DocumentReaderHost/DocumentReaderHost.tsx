import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {WebView, type WebViewMessageEvent} from 'react-native-webview';

import {attachReader, type ReadingJob} from '../../services/documents';

const PAGE =
  Platform.OS === 'android'
    ? 'file:///android_asset/reader/index.html'
    : 'reader/index.html';
/** A document that takes longer than this has gone wrong. */
const PATIENCE_MS = 90000;
/** The page and its memory go away once nothing has been read for a while. */
const REST_MS = 60000;

/**
 * The unseen page that turns documents into words. It is made when a file is
 * picked, may not use the network, and never shows anything.
 */
export const DocumentReaderHost: React.FC = () => {
  const [awake, setAwake] = useState(false);
  const page = useRef<React.ComponentRef<typeof WebView>>(null);
  const isReady = useRef(false);
  const queue = useRef<ReadingJob[]>([]);
  const current = useRef<ReadingJob | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const next = useCallback(async () => {
    if (!isReady.current || current.current) {
      return;
    }
    const job = queue.current.shift();
    clearTimeout(timer.current);
    if (!job) {
      timer.current = setTimeout(() => {
        isReady.current = false;
        setAwake(false);
      }, REST_MS);
      return;
    }
    current.current = job;
    const send = (script: string) =>
      page.current?.injectJavaScript(`${script};true;`);
    timer.current = setTimeout(() => {
      job.fail('failed');
      current.current = null;
      // The page may still be busy with it, so start with a fresh one.
      isReady.current = false;
      page.current?.reload();
    }, PATIENCE_MS);
    try {
      send('reader.begin()');
      for (let index = 0; index < job.pieces; index++) {
        send(`reader.chunk(${JSON.stringify(await job.piece(index))})`);
      }
      send(
        `reader.finish(${[job.id, job.name, job.limit, job.wantPictures]
          .map(value => JSON.stringify(value))
          .join(',')})`,
      );
    } catch (error) {
      console.warn('Could not hand over a document:', error);
      job.fail('failed');
      current.current = null;
      next();
    }
  }, []);

  useEffect(() => {
    const detach = attachReader(job => {
      queue.current.push(job);
      setAwake(true);
      next();
    });
    return () => {
      detach();
      clearTimeout(timer.current);
    };
  }, [next]);

  const heard = ({nativeEvent}: WebViewMessageEvent) => {
    let message;
    try {
      message = JSON.parse(nativeEvent.data);
    } catch {
      return;
    }
    if (message.ready) {
      isReady.current = true;
      next();
      return;
    }
    const job = current.current;
    if (!job || message.id !== job.id) {
      return;
    }
    current.current = null;
    if (message.problem) {
      job.fail(message.problem);
    } else {
      job.done(message);
    }
    next();
  };
  const lost = () => {
    current.current?.fail('failed');
    current.current = null;
    isReady.current = false;
    setAwake(queue.current.length > 0);
  };

  return awake ? (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.unseen}>
      <WebView
        ref={page}
        testID="document-reader"
        source={{uri: PAGE}}
        originWhitelist={['file://*']}
        onShouldStartLoadWithRequest={({url}) => url === PAGE}
        onMessage={heard}
        onRenderProcessGone={lost}
        onError={lost}
        allowFileAccess
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        domStorageEnabled={false}
        incognito
        setSupportMultipleWindows={false}
      />
    </View>
  ) : null;
};

const styles = StyleSheet.create({
  unseen: {position: 'absolute', width: 1, height: 1, opacity: 0, left: -10},
});
