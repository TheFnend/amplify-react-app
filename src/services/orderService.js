import { generateClient } from 'aws-amplify/data';
import { uploadData, getUrl, remove } from 'aws-amplify/storage';

const client = generateClient();

/**
 * 拉取当前用户的全部订单（自动处理 AppSync 分页，避免超 100 条截断）
 */
export async function fetchAllOrders() {
  const allItems = [];
  let nextToken = null;

  do {
    const response = await client.models.Order.list({
      limit: 200,
      nextToken,
    });
    if (response.errors) {
      throw new Error(response.errors.map((e) => e.message).join('; '));
    }
    if (response.data) {
      allItems.push(...response.data);
    }
    nextToken = response.nextToken;
  } while (nextToken);

  return allItems;
}

/**
 * 创建新订单
 */
export async function createOrder(payload) {
  const { data, errors } = await client.models.Order.create({
    cn: payload.cn.trim(),
    character: payload.character.trim(),
    contact: payload.contact,
    neededDate: payload.neededDate,
    orderDate: payload.orderDate,
    depositPaid: Boolean(payload.depositPaid),
    finalAmount: Number(payload.finalAmount),
    shippingIncluded: Boolean(payload.shippingIncluded),
    blankPurchased: Boolean(payload.blankPurchased),
    cakeBox: payload.cakeBox || '不需要',
    status: payload.status || '待制作',
    legacyCreatedAt: payload.legacyCreatedAt || undefined,
  });

  if (errors) {
    throw new Error(errors.map((e) => e.message).join('; '));
  }
  return data;
}

/**
 * 更新订单字段（支持单字段快捷更新及全量表单更新）
 */
export async function updateOrder(id, fields) {
  const patch = { id, ...fields };
  if ('finalAmount' in patch) {
    patch.finalAmount = Number(patch.finalAmount);
  }
  const { data, errors } = await client.models.Order.update(patch);
  if (errors) {
    throw new Error(errors.map((e) => e.message).join('; '));
  }
  return data;
}

/**
 * 删除单条订单
 */
export async function deleteOrder(id) {
  const { errors } = await client.models.Order.delete({ id });
  if (errors) {
    throw new Error(errors.map((e) => e.message).join('; '));
  }
}

/**
 * 批量删除订单
 */
export async function batchDeleteOrders(ids) {
  const results = await Promise.all(ids.map((id) => deleteOrder(id)));
  return results.length;
}

/**
 * 兼容旧版 data_manager.py 的 JSON 批量导入
 * 支持下划线命名(needed_date)和驼峰命名(neededDate)
 */
export async function importOrdersFromJson(rawList, existingOrders, clearExisting = false) {
  if (!Array.isArray(rawList)) {
    throw new Error('JSON 格式错误：根元素必须是订单数组');
  }

  // 若选择覆盖导入，先清空现有云端订单
  if (clearExisting && existingOrders.length > 0) {
    await batchDeleteOrders(existingOrders.map((o) => o.id));
  }

  const existingKeys = new Set(
    clearExisting
      ? []
      : existingOrders.map((o) => `${o.cn}||${o.character}||${o.neededDate}`)
  );

  let importedCount = 0;
  let skippedCount = 0;

  // 分批并发写入，兼顾速度与 DynamoDB 吞吐平稳
  const toCreate = [];
  for (const item of rawList) {
    const cn = item.cn;
    const character = item.character;
    const contact = item.contact || 'QQ';
    const neededDate = item.neededDate || item.needed_date;
    const orderDate = item.orderDate || item.order_date || neededDate;
    const finalAmount = item.finalAmount ?? item.final_amount ?? 0;

    if (!cn || !character || !neededDate) {
      skippedCount += 1;
      continue;
    }

    const dedupeKey = `${cn}||${character}||${neededDate}`;
    if (!clearExisting && existingKeys.has(dedupeKey)) {
      skippedCount += 1;
      continue;
    }
    existingKeys.add(dedupeKey);

    toCreate.push({
      cn: String(cn),
      character: String(character),
      contact: String(contact),
      neededDate: String(neededDate).slice(0, 10),
      orderDate: String(orderDate).slice(0, 10),
      depositPaid: Boolean(item.depositPaid ?? item.deposit_paid ?? false),
      finalAmount: Number(finalAmount) || 0,
      shippingIncluded: Boolean(item.shippingIncluded ?? item.shipping_included ?? false),
      blankPurchased: Boolean(item.blankPurchased ?? item.blank_purchased ?? false),
      cakeBox: String(item.cakeBox ?? item.cake_box ?? '不需要'),
      status: String(item.status || '待制作'),
      legacyCreatedAt: item.created_at || item.legacyCreatedAt || undefined,
    });
  }

  const CHUNK_SIZE = 10;
  for (let i = 0; i < toCreate.length; i += CHUNK_SIZE) {
    const batch = toCreate.slice(i, i + CHUNK_SIZE);
    await Promise.all(batch.map((payload) => createOrder(payload)));
    importedCount += batch.length;
  }

  return { importedCount, skippedCount };
}

/**
 * 导出订单为与旧版兼容的 JSON 文件
 */
export function downloadOrdersAsJson(orders) {
  const formatted = orders.map((o) => ({
    id: o.id,
    cn: o.cn,
    character: o.character,
    contact: o.contact,
    needed_date: o.neededDate,
    order_date: o.orderDate,
    deposit_paid: Boolean(o.depositPaid),
    final_amount: Number(o.finalAmount || 0),
    shipping_included: Boolean(o.shippingIncluded),
    blank_purchased: Boolean(o.blankPurchased),
    cake_box: o.cakeBox || '不需要',
    status: o.status || '待制作',
    created_at: o.legacyCreatedAt || o.createdAt || '',
  }));

  const blob = new Blob([JSON.stringify(formatted, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerFileDownload(blob, `orders_backup_${formatFileTimestamp()}.json`);
}

/**
 * 导出订单为带 UTF-8 BOM 的 Excel 兼容 CSV 文件
 */
export function downloadOrdersAsCsv(orders) {
  const headers = [
    'Coser姓名',
    '角色名称',
    '联系平台',
    '客户需要时间',
    '下单时间',
    '定金支付',
    '尾款金额',
    '是否含邮',
    '毛坯购买',
    '蛋糕盒包装',
    '订单状态',
  ];

  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = orders.map((o) => [
    o.cn,
    o.character,
    o.contact,
    o.neededDate,
    o.orderDate,
    o.depositPaid ? '已付' : '未付',
    Number(o.finalAmount || 0).toFixed(2),
    o.shippingIncluded ? '含邮' : '不含邮',
    o.blankPurchased ? '已购' : '未购',
    o.cakeBox || '不需要',
    o.status || '待制作',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  triggerFileDownload(blob, `orders_export_${formatFileTimestamp()}.csv`);
}

function triggerFileDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatFileTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(
    d.getHours()
  )}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

// ==================== 用户设置 & S3 背景图管理 ====================

/**
 * 获取当前用户云端设置及 S3 背景图签名 URL
 */
export async function fetchUserSetting() {
  const { data: items, errors } = await client.models.UserSetting.list({ limit: 1 });
  if (errors) {
    throw new Error(errors.map((e) => e.message).join('; '));
  }
  const setting = items?.[0] || null;
  if (!setting) {
    return { record: null, bgImageUrl: '' };
  }

  let bgImageUrl = '';
  if (setting.bgImagePath) {
    try {
      const link = await getUrl({ path: setting.bgImagePath });
      bgImageUrl = link.url.toString();
    } catch (err) {
      console.warn('获取 S3 背景图链接失败:', err);
    }
  }
  return { record: setting, bgImageUrl };
}

/**
 * 保存或更新用户设置
 */
export async function saveUserSetting(existingId, payload) {
  if (existingId) {
    const { data, errors } = await client.models.UserSetting.update({
      id: existingId,
      ...payload,
    });
    if (errors) throw new Error(errors.map((e) => e.message).join('; '));
    return data;
  }
  const { data, errors } = await client.models.UserSetting.create(payload);
  if (errors) throw new Error(errors.map((e) => e.message).join('; '));
  return data;
}

/**
 * 上传自定义背景图至 S3 用户隔离目录，若存在旧图则清理
 */
export async function uploadBackgroundImage(file, oldPath) {
  if (oldPath) {
    try {
      await remove({ path: oldPath });
    } catch (err) {
      console.warn('清理旧背景图失败（可忽略）:', err);
    }
  }

  const safeName = `${Date.now()}_bg_${file.name.replace(/\s+/g, '_')}`;
  const result = await uploadData({
    path: ({ identityId }) => `media/${identityId}/${safeName}`,
    data: file,
    options: { contentType: file.type },
  }).result;

  const link = await getUrl({ path: result.path });
  return { path: result.path, url: link.url.toString() };
}

/**
 * 清除自定义背景图
 */
export async function clearBackgroundImage(oldPath) {
  if (oldPath) {
    try {
      await remove({ path: oldPath });
    } catch (err) {
      console.warn('删除 S3 背景图失败:', err);
    }
  }
}
