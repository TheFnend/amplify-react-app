import React, { useState, useMemo } from 'react';
import { getOrderUrgencyType, getTodayStr } from '../utils/orderUtils';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

/**
 * 订单排期日历视图
 */
export default function CalendarView({ orders, onEditClick }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0 ~ 11
  const todayStr = getTodayStr();

  const handlePrevMonth = () => {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  // 按日期聚合订单
  const ordersByDate = useMemo(() => {
    const map = {};
    orders.forEach((o) => {
      if (!o.neededDate) return;
      if (!map[o.neededDate]) map[o.neededDate] = [];
      map[o.neededDate].push(o);
    });
    return map;
  }, [orders]);

  // 生成当前月历格子
  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const grid = [];

    for (let i = 0; i < firstDay; i += 1) {
      grid.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(
        day
      ).padStart(2, '0')}`;
      grid.push({
        day,
        dateStr,
        items: ordersByDate[dateStr] || [],
      });
    }
    return grid;
  }, [year, month, ordersByDate]);

  return (
    <div className="view-container">
      <div className="panel calendar-header-bar">
        <div className="calendar-nav">
          <button type="button" className="btn-secondary" onClick={handlePrevMonth}>
            ‹ 上个月
          </button>
          <h2>
            {year} 年 {month + 1} 月
          </h2>
          <button type="button" className="btn-secondary" onClick={handleNextMonth}>
            下个月 ›
          </button>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setYear(now.getFullYear());
            setMonth(now.getMonth());
          }}
        >
          回到本月
        </button>
      </div>

      <div className="panel calendar-panel">
        <div className="calendar-weekdays">
          {WEEKDAYS.map((w) => (
            <div key={w} className="calendar-weekday">
              周{w}
            </div>
          ))}
        </div>

        <div className="calendar-grid">
          {cells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="calendar-cell empty" />;
            }
            const isToday = cell.dateStr === todayStr;
            return (
              <div
                key={cell.dateStr}
                className={`calendar-cell ${isToday ? 'is-today' : ''}`}
              >
                <div className="calendar-day-num">
                  <span>{cell.day}</span>
                  {cell.items.length > 0 && (
                    <span className="calendar-count">{cell.items.length}单</span>
                  )}
                </div>

                <div className="calendar-items">
                  {cell.items.map((order) => {
                    const urgency = getOrderUrgencyType(order);
                    return (
                      <button
                        type="button"
                        key={order.id}
                        className={`calendar-chip row-${urgency}`}
                        onClick={() => onEditClick(order)}
                        title={`${order.cn} - ${order.character} (${order.status})`}
                      >
                        {order.cn} · {order.character}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
