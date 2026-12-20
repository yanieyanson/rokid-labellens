export function readAttr(event, name) {
  const target = event && event.currentTarget ? event.currentTarget : null;
  if (!target) return '';
  const dataset = target.dataset || {};
  const camel = name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
  if (dataset[camel]) return String(dataset[camel]);
  if (dataset[name]) return String(dataset[name]);
  const attributes = target.attributes || {};
  if (attributes[`data-${name}`]) return String(attributes[`data-${name}`]);
  if (attributes[name]) return String(attributes[name]);
  return '';
}
