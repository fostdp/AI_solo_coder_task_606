import { useState, useEffect } from 'react';
import { Trash2, Calendar, Zap, Droplets, Trophy, Target, Shield, Thermometer, ChevronDown, ChevronUp } from 'lucide-react';
import type { SimulationRecord } from '@/types';

export default function HistoryPage() {
  const [records, setRecords] = useState<SimulationRecord[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    loadRecords();
  }, []);

  const loadRecords = () => {
    const stored = localStorage.getItem('simulation_records');
    if (stored) {
      try {
        setRecords(JSON.parse(stored));
      } catch {
        setRecords([]);
      }
    }
  };

  const clearRecords = () => {
    localStorage.removeItem('simulation_records');
    setRecords([]);
  };

  const formatDate = (timestamp: number): string => {
    return new Date(timestamp).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getScoreColor = (score: number): string => {
    if (score >= 70) return 'text-green-400';
    if (score >= 50) return 'text-yellow-400';
    if (score >= 30) return 'text-orange-400';
    return 'text-red-400';
  };

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const ThermalDosePreview = ({ record }: { record: SimulationRecord }) => {
    if (!record.thermalDoseMap || record.thermalDoseMap.length === 0) {
      return (
        <div className="text-center text-gray-500 text-sm py-4">
          暂无热剂量数据
        </div>
      );
    }

    const doseMap = record.thermalDoseMap;
    const previewSize = 120;
    const gridSize = doseMap.length;
    const cellSize = previewSize / gridSize;

    const maxDose = Math.max(...doseMap.flat());

    return (
      <div className="flex gap-6 items-start">
        <div>
          <div className="text-xs text-gray-400 mb-2">CEM43 热剂量分布</div>
          <div
            className="bg-dark-800 rounded-lg overflow-hidden border border-dark-600"
            style={{ width: previewSize, height: previewSize }}
          >
            <svg width={previewSize} height={previewSize}>
              {doseMap.map((row, y) =>
                row.map((dose, x) => {
                  const normalized = Math.min(1, dose / Math.max(maxDose, 1));
                  const r = Math.round(50 + normalized * 200);
                  const g = Math.round(200 - normalized * 150);
                  const b = Math.round(255 - normalized * 200);
                  return (
                    <rect
                      key={`${x}-${y}`}
                      x={x * cellSize}
                      y={y * cellSize}
                      width={cellSize + 0.5}
                      height={cellSize + 0.5}
                      fill={`rgb(${r}, ${g}, ${b})`}
                    />
                  );
                })
              )}
            </svg>
          </div>
        </div>

        <div className="flex-1">
          <div className="text-xs text-gray-400 mb-2">热剂量统计</div>
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-dark-800/50 rounded p-2">
              <div className="text-xs text-gray-500">平均剂量</div>
              <div className="text-lg font-bold text-cyan-400">
                {record.avgTumorDose?.toFixed(1) || 0}
              </div>
              <div className="text-xs text-gray-500">CEM43 min</div>
            </div>
            <div className="bg-dark-800/50 rounded p-2">
              <div className="text-xs text-gray-500">最大剂量</div>
              <div className="text-lg font-bold text-red-400">
                {record.maxTumorDose?.toFixed(1) || 0}
              </div>
              <div className="text-xs text-gray-500">CEM43 min</div>
            </div>
            <div className="bg-dark-800/50 rounded p-2">
              <div className="text-xs text-gray-500">最小剂量</div>
              <div className="text-lg font-bold text-blue-400">
                {record.minTumorDose?.toFixed(1) || 0}
              </div>
              <div className="text-xs text-gray-500">CEM43 min</div>
            </div>
          </div>
          <div className="mt-3 text-xs text-gray-500">
            <span className="text-gray-400">疗效评估：</span>
            {(record.avgTumorDose || 0) >= 240 ? (
              <span className="text-green-400 font-medium">达到有效治疗剂量 (≥240 CEM43)</span>
            ) : (
              <span className="text-yellow-400 font-medium">未达到有效治疗剂量</span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 lg:p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-white glow-text">
            历史记录
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            查看过去的模拟结果、参数配置和热剂量数据
          </p>
        </div>
        {records.length > 0 && (
          <button
            onClick={clearRecords}
            className="flex items-center gap-2 px-4 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-900/20 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            清空记录
          </button>
        )}
      </div>

      {records.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Calendar className="w-16 h-16 text-gray-600 mx-auto mb-4" />
          <h3 className="text-xl font-medium text-gray-400 mb-2">暂无记录</h3>
          <p className="text-sm text-gray-500">
            完成模拟后，点击"保存记录"按钮将结果保存到这里
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {records.map((record, index) => (
            <div key={record.id} className="glass-card">
              <div
                className="p-5 cursor-pointer hover:bg-dark-800/30 transition-colors"
                onClick={() => toggleExpand(record.id)}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
                      <span className="font-display font-bold text-white">
                        #{records.length - index}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-sm text-gray-400">
                        <Calendar className="w-4 h-4" />
                        {formatDate(record.timestamp)}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        时长: {Math.floor(record.duration)}s
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-xs text-gray-400 mb-1">最终得分</div>
                      <div className={`text-3xl font-display font-bold ${getScoreColor(record.finalScore)}`}>
                        {record.finalScore.toFixed(0)}
                      </div>
                    </div>
                    {expandedId === record.id ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-dark-800/50 rounded-lg p-3">
                    <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
                      <Zap className="w-3 h-3 text-yellow-400" />
                      磁场频率
                    </div>
                    <div className="text-lg font-display font-bold text-yellow-400">
                      {record.finalParams.frequency} <span className="text-xs text-gray-500">kHz</span>
                    </div>
                  </div>

                  <div className="bg-dark-800/50 rounded-lg p-3">
                    <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
                      <Droplets className="w-3 h-3 text-cyan-400" />
                      颗粒浓度
                    </div>
                    <div className="text-lg font-display font-bold text-cyan-400">
                      {record.finalParams.concentration.toFixed(1)} <span className="text-xs text-gray-500">mg/mL</span>
                    </div>
                  </div>

                  <div className="bg-dark-800/50 rounded-lg p-3">
                    <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
                      <Target className="w-3 h-3 text-green-400" />
                      肿瘤灭活
                    </div>
                    <div className="text-lg font-display font-bold text-green-400">
                      {(record.tumorNecrosisRate * 100).toFixed(0)}%
                    </div>
                  </div>

                  <div className="bg-dark-800/50 rounded-lg p-3">
                    <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
                      <Shield className="w-3 h-3 text-red-400" />
                      组织损伤
                    </div>
                    <div className="text-lg font-display font-bold text-red-400">
                      {(record.healthyDamageRate * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>

              {expandedId === record.id && (
                <div className="px-5 pb-5 pt-2 border-t border-dark-700">
                  <ThermalDosePreview record={record} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
