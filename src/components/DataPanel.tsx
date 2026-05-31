import { Thermometer, Target, Shield, Timer, Trophy, AlertTriangle } from 'lucide-react';
import { useSimulationStore } from '@/store/simulationStore';

export default function DataPanel() {
  const {
    timeElapsed,
    maxTime,
    tumorCenterTemp,
    maxHealthyTemp,
    avgThermalDose,
    tumorNecrosisRate,
    healthyDamageRate,
    score,
    isRunning,
    isFinished,
    saveRecord,
  } = useSimulationStore();

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getTemperatureColor = (temp: number): string => {
    if (temp < 40) return 'text-blue-400';
    if (temp < 45) return 'text-yellow-400';
    if (temp < 55) return 'text-orange-400';
    return 'text-red-400';
  };

  const getScoreColor = (s: number): string => {
    if (s >= 70) return 'text-green-400';
    if (s >= 50) return 'text-yellow-400';
    if (s >= 30) return 'text-orange-400';
    return 'text-red-400';
  };

  return (
    <div className="glass-card p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-display font-bold text-white glow-text flex items-center gap-2">
          <Thermometer className="w-5 h-5 text-red-400" />
          实时数据
        </h2>
        {isFinished && (
          <button
            onClick={saveRecord}
            className="text-xs px-3 py-1 bg-primary-600 hover:bg-primary-500 rounded-full transition-colors"
          >
            保存记录
          </button>
        )}
      </div>

      <div className="data-card">
        <div className="flex items-center justify-between mb-2">
          <span className="text-gray-400 text-sm flex items-center gap-2">
            <Timer className="w-4 h-4" />
            剩余时间
          </span>
          <span className={`font-display font-bold ${isRunning && !isFinished ? 'text-primary-400' : 'text-gray-400'}`}>
            {formatTime(maxTime - timeElapsed)}
          </span>
        </div>
        <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-primary-500 to-primary-400 transition-all duration-100"
            style={{ width: `${((maxTime - timeElapsed) / maxTime) * 100}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="data-card">
          <div className="flex items-center gap-2 mb-1">
            <Target className="w-4 h-4 text-orange-400" />
            <span className="text-xs text-gray-400">肿瘤中心温</span>
          </div>
          <div className={`text-2xl font-display font-bold ${getTemperatureColor(tumorCenterTemp)}`}>
            {tumorCenterTemp.toFixed(1)}°C
          </div>
        </div>

        <div className="data-card">
          <div className="flex items-center gap-2 mb-1">
            <Shield className="w-4 h-4 text-cyan-400" />
            <span className="text-xs text-gray-400">正常组织最高</span>
          </div>
          <div className={`text-2xl font-display font-bold ${getTemperatureColor(maxHealthyTemp)}`}>
            {maxHealthyTemp.toFixed(1)}°C
          </div>
        </div>
      </div>

      <div className="data-card">
        <div className="flex items-center gap-2 mb-2">
          <AlertTriangle className="w-4 h-4 text-yellow-400" />
          <span className="text-xs text-gray-400">热剂量 (CEM43)</span>
        </div>
        <div className="text-2xl font-display font-bold text-yellow-400">
          {avgThermalDose.toFixed(1)} <span className="text-sm text-gray-500">min</span>
        </div>
        <div className="mt-2 text-xs text-gray-500">
          &gt;240 min 视为有效治疗剂量
        </div>
      </div>

      <div className="space-y-3">
        <div className="data-card">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-gray-300 flex items-center gap-2">
              <Target className="w-4 h-4 text-green-400" />
              肿瘤灭活率
            </span>
            <span className="text-lg font-bold text-green-400">
              {(tumorNecrosisRate * 100).toFixed(0)}%
            </span>
          </div>
          <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-green-600 to-green-400 transition-all duration-300"
              style={{ width: `${tumorNecrosisRate * 100}%` }}
            />
          </div>
        </div>

        <div className="data-card">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-gray-300 flex items-center gap-2">
              <Shield className="w-4 h-4 text-red-400" />
              正常组织损伤
            </span>
            <span className="text-lg font-bold text-red-400">
              {(healthyDamageRate * 100).toFixed(1)}%
            </span>
          </div>
          <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-red-600 to-red-400 transition-all duration-300"
              style={{ width: `${healthyDamageRate * 100}%` }}
            />
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-gray-700">
        <div className="flex items-center justify-between mb-3">
          <span className="text-gray-300 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-400" />
            综合得分
          </span>
          <span className={`text-3xl font-display font-bold ${getScoreColor(score)} glow-text`}>
            {score.toFixed(0)}
          </span>
        </div>

        <div className="relative h-4 bg-dark-700 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              score >= 70 ? 'bg-gradient-to-r from-green-600 to-green-400' :
              score >= 50 ? 'bg-gradient-to-r from-yellow-600 to-yellow-400' :
              'bg-gradient-to-r from-red-600 to-red-400'
            }`}
            style={{ width: `${score}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-xs font-medium text-white/80">
              {score >= 70 ? '优秀' : score >= 50 ? '良好' : score >= 30 ? '一般' : '需要改进'}
            </span>
          </div>
        </div>
      </div>

      {isFinished && (
        <div className="p-4 bg-primary-900/30 rounded-lg border border-primary-500/30 text-center">
          <p className="text-sm text-primary-300 mb-1">模拟完成！</p>
          <p className="text-lg font-display font-bold text-white">
            最终得分: <span className={getScoreColor(score)}>{score.toFixed(0)}</span>
          </p>
        </div>
      )}
    </div>
  );
}
