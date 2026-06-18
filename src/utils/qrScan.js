const collectCandidateIds = (source) => {
  if (!source || typeof source !== "object") return [];
  return [
    source.id,
    source.item_id,
    source.itemId,
    source.order_item_id,
    source.orderItemId,
    source.voucher_id,
    source.voucherId,
    source.bill_id,
    source.billId,
    source.scanned_item_id,
    source.scannedItemId,
  ];
};

const normalizeIdSet = (ids) =>
  new Set(
    ids
      .filter((value) => value !== undefined && value !== null && String(value).trim() !== "")
      .map((value) => String(value).toLowerCase())
  );

const getItemIds = (item) =>
  normalizeIdSet([
    item?.id,
    item?.item_id,
    item?.itemId,
    item?.order_item_id,
    item?.orderItemId,
    item?.voucher_id,
    item?.voucherId,
    item?.bill_id,
    item?.billId,
    item?.item?.id,
  ]);

export const resolveSingleScannedItem = (result) => {
  if (!result || typeof result !== "object") return null;

  const directSingle = [
    result.item,
    result.verifiedItem,
    result.verified_item,
    result.scannedItem,
    result.scanned_item,
  ].find((entry) => entry && typeof entry === "object" && !Array.isArray(entry));
  if (directSingle) return directSingle;

  const idSet = normalizeIdSet(collectCandidateIds(result));
  const orderItems = Array.isArray(result.order?.items) ? result.order.items : [];

  if (idSet.size > 0 && orderItems.length > 0) {
    const matched = orderItems.find((item) => {
      const itemIds = getItemIds(item);
      return [...itemIds].some((id) => idSet.has(id));
    });
    if (matched) return matched;
  }

  const directList = [
    result.items,
    result.verifiedItems,
    result.verified_items,
    result.scannedItems,
    result.scanned_items,
  ].find((entry) => Array.isArray(entry) && entry.length > 0);
  if (directList) return directList[0];

  if (orderItems.length > 0) return orderItems[0];
  return null;
};

export const resolveSingleScannedItems = (result) => {
  const item = resolveSingleScannedItem(result);
  return item ? [item] : [];
};

export const getScanOrderDisplayId = (result) => {
  const order = result?.order || {};
  return order.code || order.order_number || order.order_id || order.id || "Unknown";
};

export const getScanItemName = (item) =>
  item?.name ||
  item?.item_name ||
  item?.product_name ||
  item?.item?.name_en ||
  item?.item?.name ||
  item?.product?.name_en ||
  item?.product?.name ||
  "Unknown Item";
