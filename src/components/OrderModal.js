import React, { useState, useEffect } from 'react';
import {
  CAKE_BOX_OPTIONS,
  CONTACT_PLATFORMS,
  ORDER_STATUSES,
  getTodayStr,
} from '../utils/orderUtils';

/**
 * 新增 / 编辑订单模态框组件
 */
export default function OrderModal({ isOpen, editingOrder, onClose, onSave }) {
  const [form, setForm] = useState({
    cn: '',
    character: '',
    contact: 'QQ',
    neededDate: getTodayStr(),
    orderDate: getTodayStr(),
    depositPaid: false,
    finalAmount: '',
    shippingIncluded: false,
    blankPurchased: false,
    cakeBox: '不需要',
    status: '待制作',
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (editingOrder) {
      setForm({
        cn: editingOrder.cn || '',
        character: editingOrder.character || '',
        contact: editingOrder.contact || 'QQ',
        neededDate: editingOrder.neededDate || getTodayStr(),
        orderDate: editingOrder.orderDate || getTodayStr(),
        depositPaid: Boolean(editingOrder.depositPaid),
        finalAmount: String(editingOrder.finalAmount ?? ''),
        shippingIncluded: Boolean(editingOrder.shippingIncluded),
        blankPurchased: Boolean(editingOrder.blankPurchased),
        cakeBox: editingOrder.cakeBox || '不需要',
        status: editingOrder.status || '待制作',
      });
    } else {
      const today = getTodayStr();
      setForm({
        cn: '',
        character: '',
        contact: 'QQ',
        neededDate: today,
        orderDate: today,
        depositPaid: false,
        finalAmount: '',
        shippingIncluded: false,
        blankPurchased: false,
        cakeBox: '不需要',
        status: '待制作',
      });
    }
  }, [isOpen, editingOrder]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.cn.trim() || !form.character.trim()) {
      setErrorMsg('请填写 Coser 姓名与角色名称');
      return;
    }
    const amt = Number(form.finalAmount);
    if (Number.isNaN(amt) || amt < 0) {
      setErrorMsg('请输入合法的非负尾款金额');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg('');
      await onSave({
        ...form,
        finalAmount: amt,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err.message || '保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{editingOrder ? '编辑订单' : '添加新订单'}</h3>
          <button type="button" className="icon-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {errorMsg && <div className="alert-error">{errorMsg}</div>}

          <div className="form-grid-2">
            <label className="form-field">
              <span>Coser 姓名 (CN) *</span>
              <input
                type="text"
                value={form.cn}
                onChange={(e) => setForm({ ...form, cn: e.target.value })}
                placeholder="例如：阿七"
                required
              />
            </label>

            <label className="form-field">
              <span>角色名称 *</span>
              <input
                type="text"
                value={form.character}
                onChange={(e) => setForm({ ...form, character: e.target.value })}
                placeholder="例如：耀骑士临光"
                required
              />
            </label>

            <label className="form-field">
              <span>联系平台 *</span>
              <select
                value={form.contact}
                onChange={(e) => setForm({ ...form, contact: e.target.value })}
              >
                {CONTACT_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>尾款金额 (¥) *</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.finalAmount}
                onChange={(e) => setForm({ ...form, finalAmount: e.target.value })}
                placeholder="0.00"
                required
              />
            </label>

            <label className="form-field">
              <span>客户需求完成日期 *</span>
              <input
                type="date"
                value={form.neededDate}
                onChange={(e) => setForm({ ...form, neededDate: e.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span>下单日期 *</span>
              <input
                type="date"
                value={form.orderDate}
                onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
                required
              />
            </label>

            <label className="form-field">
              <span>蛋糕盒包装</span>
              <select
                value={form.cakeBox}
                onChange={(e) => setForm({ ...form, cakeBox: e.target.value })}
              >
                {CAKE_BOX_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            {editingOrder && (
              <label className="form-field">
                <span>订单状态</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="checkbox-row">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.depositPaid}
                onChange={(e) => setForm({ ...form, depositPaid: e.target.checked })}
              />
              <span>定金已付</span>
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.shippingIncluded}
                onChange={(e) =>
                  setForm({ ...form, shippingIncluded: e.target.checked })
                }
              />
              <span>尾款含邮费</span>
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.blankPurchased}
                onChange={(e) =>
                  setForm({ ...form, blankPurchased: e.target.checked })
                }
              />
              <span>毛坯已购</span>
            </label>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? '保存中...' : '保存订单'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
