import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

/**
 * 07妙妙屋订单管理系统 - Amplify Gen 2 云端数据模型
 * 对应原 Flask SQLAlchemy Order 模型，并扩展云端用户个性化设置
 */
const schema = a.schema({
  // 假发制作订单表
  Order: a
    .model({
      cn: a.string().required(),               // Coser 姓名
      character: a.string().required(),        // 角色名称
      contact: a.string().required(),          // 联系平台 (QQ / 微信 / 闲鱼等)
      neededDate: a.date().required(),         // 客户需要完成时间 (YYYY-MM-DD)
      orderDate: a.date().required(),          // 下单时间 (YYYY-MM-DD)
      depositPaid: a.boolean().default(false), // 定金支付状态
      finalAmount: a.float().required(),       // 尾款金额
      shippingIncluded: a.boolean().default(false), // 尾款是否包含邮费
      blankPurchased: a.boolean().default(false),   // 毛坯购买状态
      cakeBox: a.string().default('不需要'),    // 蛋糕盒包装需求 ('需要' / '不需要')
      status: a.string().default('待制作'),     // 订单状态 ('待制作' / '已完成' / '已发货' / '已取消')
      legacyCreatedAt: a.string(),             // 兼容旧版导入的原始创建时间
    })
    .authorization((allow) => [allow.owner()]),

  // 用户个性化设置表（云端同步背景图与透明度）
  UserSetting: a
    .model({
      bgImagePath: a.string(),                 // S3 存储的背景图片路径
      bgOpacity: a.float().default(0.15),      // 背景透明度 (0.0 ~ 1.0)
      shopName: a.string().default('07妙妙屋订单管理系统'),
    })
    .authorization((allow) => [allow.owner()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
