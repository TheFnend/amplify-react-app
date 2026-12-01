/**
 * 订单业务逻辑与统计计算纯函数工具集
 */

export const ORDER_STATUSES = ['待制作', '制作中', '已完成', '已发货', '已取消'];
export const CONTACT_PLATFORMS = ['QQ', '微信', '闲鱼'];
export const CAKE_BOX_OPTIONS = ['不需要', '需要'];

/**
 * 获取今日日期字符串 (YYYY-MM-DD, 本地时区)
 */
export function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 计算距客户需求日期还剩多少天 (基于 YYYY-MM-DD 字符串消除时分秒偏差)
 */
export function getDaysLeft(neededDateStr) {
  if (!neededDateStr) return 0;
  const today = new Date(`${getTodayStr()}T00:00:00`);
  const target = new Date(`${neededDateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

/**
 * 根据状态和剩余天数计算行样式等级（完全对齐原版 dashboard_index.html 规则）
 */
export function getOrderUrgencyType(order) {
  if (order.status === '已完成') return 'completed';
  if (order.status === '已发货') return 'shipped';
  if (order.status === '已取消') return 'cancelled';

  const daysLeft = getDaysLeft(order.neededDate);
  if (daysLeft < 0) return 'expired';
  if (daysLeft <= 3) return 'very-urgent';
  if (daysLeft <= 7) return 'urgent';
  return 'normal';
}

/**
 * 计算主页统计指标及分析页面聚合数据
 */
export function computeOrderStats(orders) {
  const activeOrders = orders.filter(
    (o) => !['已完成', '已发货', '已取消'].includes(o.status)
  );
  const completedOrShipped = orders.filter((o) =>
    ['已完成', '已发货'].includes(o.status)
  );

  let expiredCount = 0;
  let veryUrgentCount = 0;
  let urgentCount = 0;
  let pendingRevenue = 0;

  activeOrders.forEach((o) => {
    const d = getDaysLeft(o.neededDate);
    if (d < 0) expiredCount += 1;
    else if (d <= 3) veryUrgentCount += 1;
    else if (d <= 7) urgentCount += 1;
    pendingRevenue += Number(o.finalAmount || 0);
  });

  const totalRevenue = completedOrShipped.reduce(
    (sum, o) => sum + Number(o.finalAmount || 0),
    0
  );
  const avgOrderValue =
    completedOrShipped.length > 0 ? totalRevenue / completedOrShipped.length : 0;

  // 各平台统计
  const platformMap = {};
  CONTACT_PLATFORMS.forEach((p) => {
    platformMap[p] = { count: 0, completedCount: 0, revenue: 0 };
  });

  // 各状态统计
  const statusMap = {};
  ORDER_STATUSES.forEach((s) => {
    statusMap[s] = 0;
  });

  // 按月度收入统计 (基于 neededDate)
  const monthlyMap = {};

  orders.forEach((o) => {
    statusMap[o.status] = (statusMap[o.status] || 0) + 1;

    const plat = o.contact || '其他';
    if (!platformMap[plat]) {
      platformMap[plat] = { count: 0, completedCount: 0, revenue: 0 };
    }
    platformMap[plat].count += 1;

    if (['已完成', '已发货'].includes(o.status)) {
      const amt = Number(o.finalAmount || 0);
      platformMap[plat].completedCount += 1;
      platformMap[plat].revenue += amt;

      const monthKey = (o.neededDate || '').slice(0, 7);
      if (monthKey && monthKey.length === 7) {
        if (!monthlyMap[monthKey]) {
          monthlyMap[monthKey] = { monthKey, orders: 0, revenue: 0 };
        }
        monthlyMap[monthKey].orders += 1;
        monthlyMap[monthKey].revenue += amt;
      }
    }
  });

  const sortedMonths = Object.keys(monthlyMap).sort();
  let prevRev = 0;
  const monthlyRows = sortedMonths.map((key) => {
    const item = monthlyMap[key];
    const [year, month] = key.split('-');
    const growth =
      prevRev > 0 ? ((item.revenue - prevRev) / prevRev) * 100 : 0;
    prevRev = item.revenue;
    return {
      monthKey: key,
      label: `${year}年${parseInt(month, 10)}月`,
      orders: item.orders,
      revenue: item.revenue,
      avgValue: item.orders > 0 ? item.revenue / item.orders : 0,
      growth,
    };
  });

  return {
    totalOrders: orders.length,
    activeCount: activeOrders.length,
    completedCount: completedOrShipped.length,
    expiredCount,
    veryUrgentCount,
    urgentCount,
    totalRevenue,
    pendingRevenue,
    avgOrderValue,
    platformMap,
    statusMap,
    monthlyRows,
  };
}
