import { decode } from 'base64-arraybuffer';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

function safeName(name: string) {
  return name.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'claimdesk';
}

/**
 * Renders HTML to a PDF and opens the share sheet.
 * The PDF bytes are written into the app's own cache folder, so Android never has to read the print
 * output file directly (that gave "Not allowed to read file under given URL" / "Missing READ permission").
 */
export async function sharePdfFromHtml(html: string, baseName: string, dialogTitle: string) {
  const printed = await Print.printToFileAsync({ html, base64: true });
  let uri = printed.uri;
  if (printed.base64) {
    const dest = new File(Paths.cache, `${safeName(baseName)}.pdf`);
    await dest.write(new Uint8Array(decode(printed.base64)));
    uri = dest.uri;
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle, UTI: 'com.adobe.pdf' });
  } else {
    Alert.alert('PDF ready', uri);
  }
}
