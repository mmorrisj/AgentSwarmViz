/** Splits a text so that each word with a hyphen, such as subagent-2 or delete-folder, can be kept on one line. */
export function wholeWords(text: string): { text: string; whole: boolean }[] {
  return text
    .split(/([^\s-]\S*-\S*[^\s-]|[^\s-]-[^\s-])/)
    .map((part, i) => ({ text: part, whole: i % 2 === 1 }))
    .filter((part) => part.text !== '');
}
