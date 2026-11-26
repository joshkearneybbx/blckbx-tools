import 'server-only';
import { createElement } from 'react';
import { renderToBuffer, type DocumentProps } from '@react-pdf/renderer';
import type { ReactElement } from 'react';
import type { ReportData } from './data';
import { ReportDocument } from './document';

/** The finished PDF as bytes. */
export async function renderReport(data: ReportData): Promise<Uint8Array> {
  const doc = createElement(ReportDocument, { d: data }) as unknown as ReactElement<DocumentProps>;
  return new Uint8Array(await renderToBuffer(doc));
}
