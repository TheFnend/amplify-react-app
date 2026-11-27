import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'amplifyNotesDrive',
  access: (allow) => ({
    // 使用 {entity_id} 为每个登录用户分配独立目录，防止越权访问他人文件
    'media/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
  }),
});