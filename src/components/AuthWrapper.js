import React from 'react';
import { I18n } from 'aws-amplify/utils';
import { Authenticator, ThemeProvider, translations } from '@aws-amplify/ui-react';

// 加载官方简体中文语言包并微调常用提示文案
I18n.putVocabularies(translations);
I18n.putVocabulariesForLanguage('zh', {
  'Sign In': '登录工作台',
  'Create Account': '注册新账号',
  'Enter your Email': '请输入管理员邮箱',
  'Enter your Password': '请输入登录密码',
  'Forgot your password?': '忘记密码？',
  'Send code': '发送验证码',
  'Confirmation Code': '邮箱验证码',
});
I18n.setLanguage('zh');

// 对齐原版 07妙妙屋仪表盘的主色调主题 (#1814F3)
const coshairTheme = {
  name: 'coshair-theme',
  tokens: {
    colors: {
      brand: {
        primary: {
          10: '#eef2ff',
          20: '#e0e7ff',
          40: '#818cf8',
          60: '#4f46e5',
          80: '#1814f3',
          90: '#110ec2',
          100: '#0b0994',
        },
      },
    },
    radii: {
      small: '8px',
      medium: '10px',
      large: '18px',
    },
  },
};

const authComponents = {
  Header() {
    return (
      <div className="auth-brand-header">
        <div className="auth-avatar-ring">
          <img
            src="/assets/头像_耀骑士临光.png"
            alt="07妙妙屋"
            className="auth-avatar"
          />
        </div>
        <h2 className="auth-title">07妙妙屋</h2>
        <p className="auth-subtitle">Cosplay 假发订单管理系统 · 云端工作台</p>
        <div className="auth-platform-badges">
          <span className="auth-badge-pill">
            <img src="/assets/qq.svg" alt="QQ" /> QQ
          </span>
          <span className="auth-badge-pill">
            <img src="/assets/wechat.svg" alt="微信" /> 微信
          </span>
          <span className="auth-badge-pill">
            <img src="/assets/xianyu.svg" alt="闲鱼" /> 闲鱼
          </span>
        </div>
      </div>
    );
  },
  Footer() {
    return (
      <div className="auth-brand-footer">
        由 AWS Cognito &amp; Amplify 安全驱动 · 保护您的店铺商业数据
      </div>
    );
  },
};

/**
 * 带品牌视觉风格包装的 Amplify 登录容器
 */
export default function AuthWrapper({ children }) {
  return (
    <ThemeProvider theme={coshairTheme}>
      <Authenticator
        components={authComponents}
        formFields={{
          signIn: {
            username: {
              label: '登录邮箱',
              placeholder: '请输入注册邮箱',
            },
            password: {
              label: '密码',
              placeholder: '请输入密码',
            },
          },
          signUp: {
            email: {
              label: '注册邮箱',
              placeholder: '用于接收 6 位数字验证码',
              order: 1,
            },
            password: {
              label: '设置密码',
              placeholder: '不少于 8 位，含大小写字母与数字',
              order: 2,
            },
            confirm_password: {
              label: '确认密码',
              placeholder: '请再次输入密码',
              order: 3,
            },
          },
        }}
      >
        {children}
      </Authenticator>
    </ThemeProvider>
  );
}
