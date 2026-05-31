import { useEffect, useRef } from 'react';
import type { TemperaturePoint, Vessel } from '@/types';
import { temperatureToColor, GRID_CONFIG, getVessels } from '@/utils/bioHeat';

interface TemperatureCanvasProps {
  temperatureField: TemperaturePoint[][];
  nanoparticleField: number[][];
  isRunning: boolean;
  size?: number;
  displayMode?: 'temperature' | 'nanoparticles' | 'perfusion' | 'thermalDose';
  showNecrosisBoundary?: boolean;
  showVessels?: boolean;
  showTumorOutline?: boolean;
  interpolation?: boolean;
}

export default function TemperatureCanvas({
  temperatureField,
  nanoparticleField,
  isRunning,
  size = 540,
  displayMode = 'temperature',
  showNecrosisBoundary = true,
  showVessels = true,
  showTumorOutline = true,
  interpolation = true,
}: TemperatureCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number>();
  const vesselsRef = useRef<Vessel[]>([]);

  useEffect(() => {
    vesselsRef.current = getVessels();
  }, []);

  const getThermalDoseColor = (dose: number): string => {
    if (dose <= 0) return 'rgb(30, 30, 80)';
    if (dose < 60) {
      const t = dose / 60;
      return `rgb(${Math.round(30 + t * 70)}, ${Math.round(30 + t * 100)}, ${Math.round(150 - t * 70)})`;
    }
    if (dose < 240) {
      const t = (dose - 60) / 180;
      return `rgb(${Math.round(100 + t * 100)}, ${Math.round(130 + t * 50)}, ${Math.round(80 + t * 20)})`;
    }
    const t = Math.min(1, (dose - 240) / 360);
    return `rgb(${Math.round(200 + t * 55)}, ${Math.round(180 - t * 80)}, ${Math.round(100 - t * 50)})`;
  };

  const getValueAt = (x: number, y: number, field: number[][] | null): number => {
    if (!field) return 0;
    const size = field.length;
    if (x < 0 || x >= size || y < 0 || y >= size) return 0;
    return field[y][x];
  };

  const bilinearInterpolate = (
    x: number,
    y: number,
    getValue: (gx: number, gy: number) => number
  ): number => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = x0 + 1;
    const y1 = y0 + 1;

    const fx = x - x0;
    const fy = y - y0;

    const v00 = getValue(x0, y0);
    const v01 = getValue(x0, y1);
    const v10 = getValue(x1, y0);
    const v11 = getValue(x1, y1);

    const v0 = v00 * (1 - fx) + v10 * fx;
    const v1 = v01 * (1 - fx) + v11 * fx;

    return v0 * (1 - fy) + v1 * fy;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { size: gridSize, tumorRadius, centerX, centerY } = GRID_CONFIG;
    const cellSize = size / gridSize;

    ctx.clearRect(0, 0, size, size);

    if (interpolation && displayMode === 'temperature') {
      const scale = 4;
      const hiResSize = gridSize * scale;
      const hiResCellSize = size / hiResSize;

      for (let hy = 0; hy < hiResSize; hy++) {
        for (let hx = 0; hx < hiResSize; hx++) {
          const gx = hx / scale;
          const gy = hy / scale;

          let color: string;
          if (displayMode === 'temperature') {
            const temp = bilinearInterpolate(gx, gy, (x, y) => {
              const point = temperatureField[y]?.[x];
              return point?.temperature || 37;
            });
            color = temperatureToColor(temp);
          } else {
            const gxInt = Math.floor(gx);
            const gyInt = Math.floor(gy);
            const point = temperatureField[gyInt]?.[gxInt];
            color = point ? temperatureToColor(point.temperature) : temperatureToColor(37);
          }

          ctx.fillStyle = color;
          ctx.fillRect(hx * hiResCellSize, hy * hiResCellSize, hiResCellSize + 0.5, hiResCellSize + 0.5);
        }
      }
    } else {
      for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
          const point = temperatureField[y]?.[x];
          if (!point) continue;

          let color: string;
          if (displayMode === 'temperature') {
            color = temperatureToColor(point.temperature);
          } else if (displayMode === 'nanoparticles') {
            const nanoConc = nanoparticleField[y]?.[x] || 0;
            const normalized = Math.min(1, nanoConc / 10);
            color = `rgb(${Math.round(50 + normalized * 200)}, ${Math.round(
              100 + normalized * 100
            )}, ${Math.round(255 - normalized * 150)})`;
          } else if (displayMode === 'thermalDose') {
            color = getThermalDoseColor(point.thermalDose);
          } else {
            const perfNorm = Math.min(1, point.perfusionRate / 0.02);
            color = `rgb(${Math.round(100 + perfNorm * 100)}, ${Math.round(
              50 + perfNorm * 150
            )}, ${Math.round(200 - perfNorm * 100)})`;
          }

          ctx.fillStyle = color;
          ctx.fillRect(x * cellSize, y * cellSize, cellSize + 0.5, cellSize + 0.5);
        }
      }
    }

    if (showNecrosisBoundary && displayMode === 'temperature') {
      drawNecrosisBoundary(ctx, temperatureField, gridSize, cellSize);
    }

    if (showVessels) {
      vesselsRef.current.forEach((vessel) => {
        ctx.strokeStyle = vessel.isArtery
          ? 'rgba(255, 100, 100, 0.65)'
          : 'rgba(100, 150, 255, 0.55)';
        ctx.lineWidth = vessel.radius * cellSize * 0.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(vessel.x1 * cellSize + cellSize / 2, vessel.y1 * cellSize + cellSize / 2);
        ctx.lineTo(vessel.x2 * cellSize + cellSize / 2, vessel.y2 * cellSize + cellSize / 2);
        ctx.stroke();

        ctx.strokeStyle = vessel.isArtery
          ? 'rgba(255, 200, 200, 0.3)'
          : 'rgba(200, 220, 255, 0.25)';
        ctx.lineWidth = vessel.radius * cellSize * 1.2;
        ctx.beginPath();
        ctx.moveTo(vessel.x1 * cellSize + cellSize / 2, vessel.y1 * cellSize + cellSize / 2);
        ctx.lineTo(vessel.x2 * cellSize + cellSize / 2, vessel.y2 * cellSize + cellSize / 2);
        ctx.stroke();
      });
    }

    if (showTumorOutline) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(
        centerX * cellSize + cellSize / 2,
        centerY * cellSize + cellSize / 2,
        tumorRadius * cellSize,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(
        centerX * cellSize + cellSize / 2,
        centerY * cellSize + cellSize / 2,
        tumorRadius * cellSize,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(100, 255, 100, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(
        centerX * cellSize + cellSize / 2,
        centerY * cellSize + cellSize / 2,
        (tumorRadius + 6) * cellSize,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const centerPoint = temperatureField[centerY]?.[centerX];
    const centerValue =
      displayMode === 'temperature'
        ? centerPoint?.temperature || 37
        : displayMode === 'nanoparticles'
        ? nanoparticleField[centerY]?.[centerX] || 0
        : displayMode === 'thermalDose'
        ? centerPoint?.thermalDose || 0
        : centerPoint?.perfusionRate || 0;

    const unit =
      displayMode === 'temperature'
        ? '°C'
        : displayMode === 'nanoparticles'
        ? 'mg/mL'
        : displayMode === 'thermalDose'
        ? 'CEM43'
        : '';
    const valueText =
      displayMode === 'perfusion'
        ? `${(centerValue * 1000).toFixed(1)}e-3`
        : `${centerValue.toFixed(1)}${unit}`;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.beginPath();
    ctx.roundRect(12, 12, 165, 48, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Orbitron, sans-serif';
    ctx.fillText(valueText, 25, 42);

    const modeLabel =
      displayMode === 'temperature'
        ? '温度场'
        : displayMode === 'nanoparticles'
        ? '纳米颗粒分布'
        : displayMode === 'thermalDose'
        ? '热剂量 CEM43'
        : '灌注率分布';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(modeLabel, 25, 55);

    const legendY = size - 50;
    const legendWidth = 220;
    const legendHeight = 24;
    const legendX = size - legendWidth - 20;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.beginPath();
    ctx.roundRect(legendX - 8, legendY - 12, legendWidth + 16, legendHeight + 28, 6);
    ctx.fill();

    const gradient = ctx.createLinearGradient(legendX, legendY, legendX + legendWidth, legendY);
    if (displayMode === 'temperature') {
      gradient.addColorStop(0, temperatureToColor(35));
      gradient.addColorStop(0.25, temperatureToColor(45));
      gradient.addColorStop(0.5, temperatureToColor(55));
      gradient.addColorStop(0.75, temperatureToColor(65));
      gradient.addColorStop(1, temperatureToColor(75));
    } else if (displayMode === 'nanoparticles') {
      gradient.addColorStop(0, 'rgb(50, 100, 255)');
      gradient.addColorStop(0.5, 'rgb(150, 180, 180)');
      gradient.addColorStop(1, 'rgb(255, 200, 100)');
    } else if (displayMode === 'thermalDose') {
      gradient.addColorStop(0, getThermalDoseColor(0));
      gradient.addColorStop(0.25, getThermalDoseColor(60));
      gradient.addColorStop(0.5, getThermalDoseColor(240));
      gradient.addColorStop(1, getThermalDoseColor(600));
    } else {
      gradient.addColorStop(0, 'rgb(100, 50, 200)');
      gradient.addColorStop(0.5, 'rgb(150, 150, 150)');
      gradient.addColorStop(1, 'rgb(200, 200, 100)');
    }

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(legendX, legendY, legendWidth, legendHeight, 4);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    if (displayMode === 'temperature') {
      ctx.fillText('35°C', legendX, legendY + legendHeight + 16);
      ctx.fillText('55°C', legendX + legendWidth / 2 - 18, legendY + legendHeight + 16);
      ctx.fillText('75°C', legendX + legendWidth - 32, legendY + legendHeight + 16);
    } else if (displayMode === 'nanoparticles') {
      ctx.fillText('0', legendX, legendY + legendHeight + 16);
      ctx.fillText('5 mg/mL', legendX + legendWidth / 2 - 22, legendY + legendHeight + 16);
      ctx.fillText('10 mg/mL', legendX + legendWidth - 45, legendY + legendHeight + 16);
    } else if (displayMode === 'thermalDose') {
      ctx.fillText('0', legendX, legendY + legendHeight + 16);
      ctx.fillText('240 min', legendX + legendWidth / 2 - 25, legendY + legendHeight + 16);
      ctx.fillText('600 min', legendX + legendWidth - 45, legendY + legendHeight + 16);
    } else {
      ctx.fillText('低', legendX, legendY + legendHeight + 16);
      ctx.fillText('中', legendX + legendWidth / 2 - 8, legendY + legendHeight + 16);
      ctx.fillText('高', legendX + legendWidth - 18, legendY + legendHeight + 16);
    }

    const indicatorX = size - 150;
    const indicatorY = 70;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.beginPath();
    ctx.roundRect(12, indicatorY - 5, 140, 75, 6);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('肿瘤边界', 25, indicatorY + 14);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(95, indicatorY + 10, 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillText('安全边界', 25, indicatorY + 36);
    ctx.strokeStyle = 'rgba(100, 255, 100, 0.6)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(95, indicatorY + 32, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffffff';
    ctx.fillText('坏死区域', 25, indicatorY + 58);
    ctx.fillStyle = 'rgba(255, 80, 80, 0.55)';
    ctx.fillRect(85, indicatorY + 49, 20, 12);
    ctx.strokeStyle = 'rgba(255, 100, 100, 0.8)';
    ctx.lineWidth = 1;
    ctx.strokeRect(85, indicatorY + 49, 20, 12);
  }, [
    temperatureField,
    nanoparticleField,
    size,
    displayMode,
    showNecrosisBoundary,
    showVessels,
    showTumorOutline,
    interpolation,
  ]);

  const drawNecrosisBoundary = (
    ctx: CanvasRenderingContext2D,
    field: TemperaturePoint[][],
    gridSize: number,
    cellSize: number
  ) => {
    const imageData = ctx.getImageData(0, 0, size, size);
    const data = imageData.data;

    for (let y = 1; y < gridSize - 1; y++) {
      for (let x = 1; x < gridSize - 1; x++) {
        const centerNecrotic = field[y][x].necrotic;

        const neighbors = [
          field[y - 1][x].necrotic,
          field[y + 1][x].necrotic,
          field[y][x - 1].necrotic,
          field[y][x + 1].necrotic,
        ];

        const isBoundary = centerNecrotic && neighbors.some((n) => !n);

        if (isBoundary) {
          const pixelX = Math.floor(x * cellSize + cellSize / 2);
          const pixelY = Math.floor(y * cellSize + cellSize / 2);

          for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
              const px = pixelX + dx;
              const py = pixelY + dy;
              if (px >= 0 && px < size && py >= 0 && py < size) {
                const idx = (py * size + px) * 4;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const alpha = Math.max(0, 1 - dist / 3) * 0.8;
                data[idx] = Math.min(255, data[idx] + 255 * alpha);
                data[idx + 1] = Math.min(255, data[idx + 1] + 50 * alpha);
                data[idx + 2] = Math.min(255, data[idx + 2] + 50 * alpha);
              }
            }
          }
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);

    ctx.strokeStyle = 'rgba(255, 80, 80, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([]);

    for (let y = 1; y < gridSize - 1; y++) {
      for (let x = 1; x < gridSize - 1; x++) {
        const centerNecrotic = field[y][x].necrotic;
        const rightNecrotic = field[y][x + 1].necrotic;
        const bottomNecrotic = field[y + 1][x].necrotic;

        if (centerNecrotic !== rightNecrotic) {
          ctx.beginPath();
          ctx.moveTo((x + 1) * cellSize, y * cellSize);
          ctx.lineTo((x + 1) * cellSize, (y + 1) * cellSize);
          ctx.stroke();
        }

        if (centerNecrotic !== bottomNecrotic) {
          ctx.beginPath();
          ctx.moveTo(x * cellSize, (y + 1) * cellSize);
          ctx.lineTo((x + 1) * cellSize, (y + 1) * cellSize);
          ctx.stroke();
        }
      }
    }
  };

  useEffect(() => {
    if (!isRunning) return;

    const animate = () => {
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isRunning]);

  return (
    <div className="canvas-container glow-blue">
      <canvas ref={canvasRef} width={size} height={size} className="block rounded-lg" />
    </div>
  );
}
