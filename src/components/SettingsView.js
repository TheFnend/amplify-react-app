import React, { useState, useRef } from 'react';
import {
  downloadOrdersAsCsv,
  downloadOrdersAsJson,
  importOrdersFromJson,
} from '../services/orderService';

/**
 * 系统设置与旧版数据迁移视图
 */
export default function SettingsView({
  orders,
  bgOpacity,
  hasBgImage,
  onUploadBg,
  onClearBg,
  onChangeOpacity,
  onOrdersImported,
}) {
  const [clearExisting, setClearExisting] = useState(false);
  const [busyMsg, setBusyMsg] = useState('');
  const [resultMsg, setResultMsg] = useState('');
  const bgInputRef = useRef(null);
  const jsonInputRef = useRef(null);

  const handleBgFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setBusyMsg('正在上传背景图至 AWS S3...');
      setResultMsg('');
      await onUploadBg(file);
      setResultMsg('背景图已上传至 S3 并同步到您的账号设置！');
    } catch (err) {
      alert(`背景上传失败：${err.message}`);
    } finally {
      setBusyMsg('');
      if (bgInputRef.current) bgInputRef.current.value = '';
    }
  };

  const handleJsonImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      clearExisting &&
      !window.confirm('您勾选了“清空现有云端数据后导入”，确定要覆盖吗？')
    ) {
      if (jsonInputRef.current) jsonInputRef.current.value = '';
      return;
    }

    try {
      setBusyMsg('正在解析并写入 AWS DynamoDB，请稍候...');
      setResultMsg('');
      const text = await file.text();
      const parsed = JSON.parse(text);
      const { importedCount, skippedCount } = await importOrdersFromJson(
        parsed,
        orders,
        clearExisting
      );
      await onOrdersImported();
      setResultMsg(
        `导入完成！成功写入 ${importedCount} 条订单${
          skippedCount > 0 ? `，跳过 ${skippedCount} 条重复/无效记录` : ''
        }。`
      );
    } catch (err) {
      alert(`导入失败：${err.message}`);
    } finally {
      setBusyMsg('');
      if (jsonInputRef.current) jsonInputRef.current.value = '';
    }
  };

  return (
    <div className="view-container">
      {busyMsg && <div className="alert-info">{busyMsg}</div>}
      {resultMsg && <div className="alert-success">{resultMsg}</div>}

      <div className="analytics-two-col">
        {/* 1. 外观与 S3 背景设置 */}
        <div className="panel">
          <h3 className="panel-title">界面外观与云端背景设置 (Amazon S3)</h3>
          <p className="panel-desc">
            上传的背景图安全存储在您的私有 AWS S3 目录中，换电脑或手机登录同样生效。
          </p>

          <div className="settings-group">
            <label className="form-field">
              <span>上传新背景图片</span>
              <input
                ref={bgInputRef}
                type="file"
                accept="image/*"
                onChange={handleBgFileChange}
                disabled={Boolean(busyMsg)}
              />
            </label>

            {hasBgImage && (
              <button
                type="button"
                className="btn-secondary"
                onClick={onClearBg}
                disabled={Boolean(busyMsg)}
              >
                清除当前背景图
              </button>
            )}

            <label className="form-field" style={{ marginTop: '16px' }}>
              <span>背景透明度：{Math.round(bgOpacity * 100)}%</span>
              <input
                type="range"
                min="0"
                max="0.8"
                step="0.05"
                value={bgOpacity}
                onChange={(e) => onChangeOpacity(Number(e.target.value))}
              />
            </label>
          </div>
        </div>

        {/* 2. 数据导出与旧版迁移 */}
        <div className="panel">
          <h3 className="panel-title">数据迁移与备份导出 (DynamoDB)</h3>
          <p className="panel-desc">
            完全兼容原版 Flask (`data_manager.py`) 导出的 JSON 备份文件，可一键将本地 SQLite 历史订单迁入云端。
          </p>

          <div className="settings-group">
            <div className="export-btn-row">
              <button
                type="button"
                className="btn-primary"
                onClick={() => downloadOrdersAsJson(orders)}
              >
                导出 JSON 备份 ({orders.length}单)
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => downloadOrdersAsCsv(orders)}
              >
                导出 Excel CSV
              </button>
            </div>

            <hr className="divider" />

            <label className="form-field">
              <span>从旧版 JSON 备份文件导入</span>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleJsonImport}
                disabled={Boolean(busyMsg)}
              />
            </label>

            <label className="checkbox-label" style={{ marginTop: '8px' }}>
              <input
                type="checkbox"
                checked={clearExisting}
                onChange={(e) => setClearExisting(e.target.checked)}
              />
              <span>清空现有云端数据后覆盖导入（默认跳过重复项）</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
