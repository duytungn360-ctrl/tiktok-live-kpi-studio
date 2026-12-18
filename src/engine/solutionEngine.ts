import type { ActionRecommendation, AgencyKpiSummary, MonthDataset } from '../types/kpi';
import {
  DIAMOND_TO_USD,
  STAR_REQUIRED_DAYS,
  TIER_MAINTAIN_RATE,
  TIER_UP_RATE,
  evaluateMonth,
  floorCents,
  formatDiamonds,
  formatHours,
  formatHoursCeil,
  formatUsd,
  getMinDiamondsForTier,
  getRemainingDaysUtc,
} from './kpiEngine';

export function generateActionRecommendations(
  dataset: MonthDataset,
  summary: AgencyKpiSummary
): ActionRecommendation[] {
  const recommendations: ActionRecommendation[] = [];
  const remainingDays = getRemainingDaysUtc(dataset);
  const revRate = summary.revenueRate;

  // 1. Agency-wide Card 3 Domino Opportunity (Next Revenue Level)
  if (
    summary.nextRevenueLevel !== null &&
    summary.nextRevenueThresholdDiamonds !== null &&
    summary.nextRevenueRate !== null &&
    summary.diamondsToNextRevenueLevel > 0
  ) {
    const gap = summary.diamondsToNextRevenueLevel;
    const newTotalDiamonds = summary.totalDiamonds + gap;
    const newCard3Exact = newTotalDiamonds * DIAMOND_TO_USD * summary.nextRevenueRate;
    const card3Gain = floorCents(newCard3Exact - summary.card3Exact);
    const dailyNeeded = remainingDays > 0 ? Math.ceil(gap / remainingDays) : gap;

    recommendations.push({
      id: `rev-domino-lv${summary.nextRevenueLevel}`,
      priority: 'critical',
      category: 'revenue_domino',
      title: `Mở khóa Cấp ${summary.nextRevenueLevel} Doanh thu (${Math.round((summary.nextRevenueThresholdDiamonds / summary.diamondBenchmark) * 100)}% quy chuẩn -> ${(summary.nextRevenueRate * 100).toFixed(0)}%)`,
      subtitle: `Chỉ thiếu ${formatDiamonds(gap)} Kim cương (cần ${formatDiamonds(dailyNeeded)}/ngày trong ${remainingDays} ngày cuối). Toàn bộ ${formatDiamonds(newTotalDiamonds)} Kim cương của đại lý sẽ được nhân hồi tố từ ${(revRate * 100).toFixed(0)}% lên ${(summary.nextRevenueRate * 100).toFixed(0)}%!`,
      diamondsNeeded: gap,
      daysNeeded: 0,
      hoursNeeded: 0,
      directBonusGain: card3Gain,
      dominoBonusGain: 0,
      totalBonusGain: card3Gain,
      roiPer1kDiamonds: gap > 0 ? floorCents((card3Gain / gap) * 1000) : null,
      feasibility:
        remainingDays === 0
          ? 'impossible_this_month'
          : dailyNeeded <= 35_000
          ? 'easy'
          : dailyNeeded <= 75_000
          ? 'moderate'
          : 'stretch',
      actionSteps: [
        `Dồn 100% nguồn lực PK / Thẻ bùng nổ cho các Idol đang cận ngưỡng tăng bậc & duy trì bậc để ăn thưởng KÉP (Quỹ 1 + Quỹ 3).`,
        `Mục tiêu ngày: đạt tối thiểu ${formatDiamonds(dailyNeeded)} Kim cương/ngày trước 23:59 UTC+0 ngày cuối tháng (06:59 sáng giờ VN ngày hôm sau).`,
      ],
    });
  }

  // 2. Creator-level Card 1 Tier Maintain / Tier Up opportunities
  for (const ev of summary.creatorEvaluations) {
    const c = ev.creator;
    if (c.diamonds === 0 && c.prevMonthTier <= 1) continue;

    // 2a. Dropped from previous tier -> Maintain opportunity!
    if (ev.tierStatus === 'dropped' && ev.diamondsToMaintainTier > 0 && ev.meetsActivityGate) {
      const gap = ev.diamondsToMaintainTier;
      const targetDiamonds = getMinDiamondsForTier(c.prevMonthTier);
      const card1Gain = floorCents(targetDiamonds * DIAMOND_TO_USD * TIER_MAINTAIN_RATE - ev.tierBonusExact);
      const extraOtherCards = floorCents(
        gap * DIAMOND_TO_USD * (ev.activityRate + ev.revenueRate + ev.starMaintainRate)
      );

      // Simulate domino if agency crosses next revenue tier
      const simDataset: MonthDataset = {
        ...dataset,
        creators: dataset.creators.map((cr) =>
          cr.id === c.id ? { ...cr, syncFromDaily: false, diamonds: targetDiamonds } : cr
        ),
        dailyLogs: [],
      };
      const simSummary = evaluateMonth(simDataset);
      const totalGain = floorCents(simSummary.totalBonus - summary.totalBonus);
      const domino = Math.max(0, floorCents(totalGain - (card1Gain + extraOtherCards)));

      const dailyReq = remainingDays > 0 ? Math.ceil(gap / remainingDays) : gap;
      const feasibility =
        remainingDays === 0
          ? 'impossible_this_month'
          : gap <= 25_000 || dailyReq <= 12_000
          ? 'easy'
          : gap <= 60_000
          ? 'moderate'
          : 'stretch';

      recommendations.push({
        id: `maintain-${c.id}`,
        priority: gap <= 20_000 ? 'critical' : 'high',
        category: 'tier_maintain',
        creatorId: c.id,
        title: `Cứu duy trì Bậc ${c.prevMonthTier} cho @${c.id} (thiếu chỉ ${formatDiamonds(gap)} KC)`,
        subtitle: `Hiện đạt ${formatDiamonds(c.diamonds)}/${formatDiamonds(targetDiamonds)} KC (đang nhận 0% Quỹ Tăng bậc). Bù đủ ${formatDiamonds(gap)} KC sẽ mở ngay 2.5% Quỹ Tăng bậc (+${formatUsd(card1Gain)}).`,
        diamondsNeeded: gap,
        daysNeeded: 0,
        hoursNeeded: 0,
        directBonusGain: floorCents(card1Gain + extraOtherCards),
        dominoBonusGain: domino,
        totalBonusGain: totalGain,
        roiPer1kDiamonds: gap > 0 ? floorCents((totalGain / gap) * 1000) : null,
        feasibility,
        actionSteps: [
          `Set 1-2 kèo PK có sắp xếp trước cho @${c.id} trong ${Math.max(1, remainingDays)} ngày cuối để gom đủ ${formatDiamonds(gap)} Kim cương.`,
          `@${c.id} đã đạt ${c.validLiveDays} ngày & ${formatHours(c.liveHours)} LIVE (đã đủ điều kiện hoạt động >= ${ev.requiredTierDays}d/${formatHours(ev.requiredTierHours)}).`,
        ],
        copyableMessage: `Chào @${c.id} ơi, tháng này em đang đạt ${c.diamonds.toLocaleString('vi-VN')} Kim cương, chỉ còn thiếu đúng ${gap.toLocaleString('vi-VN')} Kim cương nữa là giữ vững Bậc ${c.prevMonthTier} (${targetDiamonds.toLocaleString('vi-VN')} KC) trước 06:59 sáng mùng 1! Anh/chị hỗ trợ set kèo PK + đẩy khung giờ vàng trong ${Math.max(1, remainingDays)} ngày cuối để chốt bậc nhé!`,
      });
    }

    // 2b. Close to Tier Up (4%) — includes BOTH B1 -> B2 (0% -> 4% retroactive!) AND maintained -> nextTier (2.5% -> 4%)!
    // STRICT Backstage rule: nextTier ONLY earns 4% if nextTier > prevMonthTier (NEVER when still dropped below prevMonthTier!)
    const candidateNextTier = ev.currentTier + 1;
    if (
      ev.nextTierTargetDiamonds !== null &&
      ev.diamondsToNextTier > 0 &&
      candidateNextTier > c.prevMonthTier &&
      ev.meetsActivityGate &&
      ((ev.currentTier === 1 && c.diamonds >= 20_000 && ev.diamondsToNextTier <= 60_000) ||
        (ev.currentTier >= 2 && ev.diamondsToNextTier <= 110_000))
    ) {
      const gap = ev.diamondsToNextTier;
      const targetDiamonds = ev.nextTierTargetDiamonds;
      const nextTier = candidateNextTier;
      const newTierBonus = targetDiamonds * DIAMOND_TO_USD * TIER_UP_RATE;
      const card1Gain = floorCents(newTierBonus - ev.tierBonusExact);
      const extraOther = floorCents(
        gap * DIAMOND_TO_USD * (ev.activityRate + ev.revenueRate + ev.starMaintainRate)
      );

      // Simulate domino
      const simDataset: MonthDataset = {
        ...dataset,
        creators: dataset.creators.map((cr) =>
          cr.id === c.id ? { ...cr, syncFromDaily: false, diamonds: targetDiamonds } : cr
        ),
        dailyLogs: [],
      };
      const simSummary = evaluateMonth(simDataset);
      const totalGain = floorCents(simSummary.totalBonus - summary.totalBonus);
      const domino = Math.max(0, floorCents(totalGain - (card1Gain + extraOther)));
      const dailyReq = remainingDays > 0 ? Math.ceil(gap / remainingDays) : gap;
      const rateJumpText =
        ev.tierRate === 0
          ? 'nhảy hồi tố 0% → 4%'
          : ev.tierRate < TIER_UP_RATE
          ? 'nhảy hồi tố 2.5% → 4%'
          : 'giữ 4% & kéo Quỹ Doanh thu';

      recommendations.push({
        id: `tierup-${c.id}`,
        priority: gap <= 45_000 && ev.tierRate < TIER_UP_RATE ? 'critical' : 'high',
        category: 'tier_up',
        creatorId: c.id,
        title: `Đẩy @${c.id} tăng lên Bậc ${nextTier} (${rateJumpText})`,
        subtitle: `Hiện ${formatDiamonds(c.diamonds)}/${formatDiamonds(targetDiamonds)} KC (thiếu ${formatDiamonds(gap)} KC). Quỹ Tăng bậc tăng +${formatUsd(card1Gain)}${domino > 0 ? ` + hiệu ứng Domino Quỹ 3 thêm +${formatUsd(domino)}` : ''}!`,
        diamondsNeeded: gap,
        daysNeeded: 0,
        hoursNeeded: 0,
        directBonusGain: floorCents(card1Gain + extraOther),
        dominoBonusGain: domino,
        totalBonusGain: totalGain,
        roiPer1kDiamonds: gap > 0 ? floorCents((totalGain / gap) * 1000) : null,
        feasibility:
          remainingDays === 0
            ? 'impossible_this_month'
            : dailyReq <= 25_000
            ? 'easy'
            : dailyReq <= 45_000
            ? 'moderate'
            : 'stretch',
        actionSteps: [
          `Lên lịch 2 trận PK lớn khung giờ vàng (20:00–23:30) cho @${c.id}, mục tiêu ~${formatDiamonds(dailyReq)} KC/ngày.`,
          `Kết hợp dùng Thẻ bùng nổ / Quảng bá của đại lý để kéo lưu lượng vào phòng LIVE.`,
        ],
        copyableMessage: `Chào @${c.id} nha! Hiện tại em đạt ${c.diamonds.toLocaleString('vi-VN')} KC, chỉ còn cách mốc Bậc ${nextTier} (${targetDiamonds.toLocaleString('vi-VN')} KC) đúng ${gap.toLocaleString('vi-VN')} KC thôi! Cố gắng đẩy PK khung giờ vàng trong ${Math.max(1, remainingDays)} ngày cuối để chốt bậc đẹp nha!`,
      });
    }

    // 3. Activity Level Up (Card 2) — Pure Time/Days, ZERO extra diamonds required!
    if (ev.nextActivityLevel !== null && c.diamonds >= 3_000) {
      const nextTh = ev.proratedActivityThresholds.find((t) => t.level === ev.nextActivityLevel);
      if (nextTh) {
        const daysNeeded = ev.daysToNextActivity;
        const hoursNeeded = ev.hoursToNextActivity;
        const rateDelta = nextTh.rate - ev.activityRate;
        const gain = floorCents(c.diamonds * DIAMOND_TO_USD * rateDelta);
        const canMakeDays = daysNeeded <= remainingDays;
        const hoursPerDay = remainingDays > 0 ? Math.max(daysNeeded > 0 ? 1 : 0, hoursNeeded / remainingDays) : 99;
        const canMakeHours = hoursPerDay <= 6.5;

        if (gain >= 0.15 && canMakeDays && canMakeHours) {
          const singleSession = daysNeeded <= 1 && hoursNeeded <= 2;
          const targetDaily = singleSession ? Math.max(daysNeeded > 0 ? 1 : 0, hoursNeeded) : hoursPerDay;
          recommendations.push({
            id: `activity-${c.id}`,
            priority: gain >= 4 ? 'critical' : 'medium',
            category: 'activity',
            creatorId: c.id,
            title: `Tăng Cấp Năng động @${c.id}: Cấp ${ev.activityLevel} -> Cấp ${ev.nextActivityLevel} (+${(rateDelta * 100).toFixed(1)}% KHÔNG CẦN thêm KC)`,
            subtitle: `Cần thêm ${daysNeeded > 0 ? `${daysNeeded} ngày hợp lệ & ` : ''}${formatHoursCeil(hoursNeeded)} LIVE (${singleSession ? `chốt trong 1 buổi ≥ ${formatHoursCeil(targetDaily)}` : `trung bình ${formatHoursCeil(targetDaily)}/ngày`}) để nhận thêm ngay +${formatUsd(gain)} trên doanh số hiện có!`,
            diamondsNeeded: 0,
            daysNeeded,
            hoursNeeded,
            directBonusGain: gain,
            dominoBonusGain: 0,
            totalBonusGain: gain,
            roiPer1kDiamonds: null,
            feasibility: hoursPerDay <= 3.5 ? 'easy' : hoursPerDay <= 5 ? 'moderate' : 'stretch',
            actionSteps: [
              `Xếp lịch LIVE bắt buộc cho @${c.id}: ${singleSession ? `1 buổi hôm nay tối thiểu ${formatHoursCeil(targetDaily)}` : `${Math.max(daysNeeded, 1)} ngày cuối, mỗi ngày tối thiểu ${formatHoursCeil(targetDaily)}`}.`,
              `Lưu ý: 1 ngày hợp lệ cần LIVE ≥ 1 giờ (60 phút), chốt ngày theo UTC+00:00 (06:59 sáng hôm sau giờ VN).`,
            ],
            copyableMessage: `@${c.id} ơi, em đang ở Cấp ${ev.activityLevel} Năng động, chỉ cần LIVE thêm ${daysNeeded > 0 ? `${daysNeeded} ngày hợp lệ (≥1h/ngày) và ` : ''}${formatHoursCeil(hoursNeeded)} nữa là lên ngay Cấp ${ev.nextActivityLevel} (+${(rateDelta * 100).toFixed(1)}% thưởng trên toàn bộ KC tháng này). Nhớ mở LIVE đúng giờ để không mất thưởng oan nhé!`,
          });
        }
      }
    }

    // 4. Star Creator 20-day Risk / Point of No Return
    if (c.starMaintainEligible && c.starDays < STAR_REQUIRED_DAYS) {
      const daysShort = STAR_REQUIRED_DAYS - c.starDays;
      const impossible = daysShort > remainingDays;
      recommendations.push({
        id: `star-risk-${c.id}`,
        priority: impossible ? 'next_month' : 'high',
        category: 'star_rescue',
        creatorId: c.id,
        title: impossible
          ? `Rớt nhãn Ngôi sao tháng này: @${c.id} (${c.starDays}/20 ngày) -> Kế hoạch phục hồi tháng sau`
          : `Gấp: Giữ nhãn Ngôi sao cho @${c.id} (cần thêm ${daysShort} ngày trong ${remainingDays} ngày)`,
        subtitle: impossible
          ? `Chỉ còn ${remainingDays} ngày nên không thể đạt mốc 20 ngày (mất 2% = ~${formatUsd(c.diamonds * DIAMOND_TO_USD * 0.02)}). Cần theo dõi từng ngày ngay từ mùng 1 tháng tới.`
          : `Đạt đủ 20 ngày sẽ giữ mức thưởng +2.0% (+${formatUsd(c.diamonds * DIAMOND_TO_USD * 0.02)}).`,
        diamondsNeeded: 0,
        daysNeeded: daysShort,
        hoursNeeded: 0,
        directBonusGain: floorCents(c.diamonds * DIAMOND_TO_USD * 0.02),
        dominoBonusGain: 0,
        totalBonusGain: impossible ? 0 : floorCents(c.diamonds * DIAMOND_TO_USD * 0.02),
        roiPer1kDiamonds: null,
        feasibility: impossible ? 'impossible_this_month' : 'moderate',
        actionSteps: impossible
          ? [
              `Gọi trao đổi 1-1 với @${c.id} kiểm tra lý do sụt giảm (${ev.momDiamondsPct !== null ? `${ev.momDiamondsPct.toFixed(1)}%` : 'mạnh'} so với tháng trước).`,
              `Thiết lập KPI tuần cho tháng sau: tối thiểu 5 ngày Ngôi sao/tuần để đạt 20 ngày ngay từ ngày 24.`,
            ]
          : [`Đảm bảo @${c.id} đạt đủ 4 trụ cột Ngôi sao (hiện diện, tương tác >= 25p, hình ảnh, tuân thủ) liên tục ${daysShort} ngày tới.`],
      });
    }

    // 5. Severe MoM Drop / Churn Alert
    if (
      c.prevMonthDiamonds >= 80_000 &&
      ev.momDiamondsPct !== null &&
      ev.momDiamondsPct <= -50 &&
      c.id !== 'ceeeee07' // ceeeee07 already has a specific maintain action
    ) {
      recommendations.push({
        id: `churn-${c.id}`,
        priority: 'risk',
        category: 'churn_risk',
        creatorId: c.id,
        title: `Cảnh báo rớt phong độ nghiêm trọng: @${c.id} (${ev.momDiamondsPct.toFixed(1)}% MoM)`,
        subtitle: `Tháng trước ~${formatDiamonds(c.prevMonthDiamonds)} KC (Bậc ${c.prevMonthTier}), tháng này tụt còn ${formatDiamonds(c.diamonds)} KC. Đang mất toàn bộ thưởng Tăng bậc & kéo tụt Quỹ Doanh thu chung.`,
        diamondsNeeded: Math.max(0, c.prevMonthDiamonds - c.diamonds),
        daysNeeded: 0,
        hoursNeeded: 0,
        directBonusGain: 0,
        dominoBonusGain: 0,
        totalBonusGain: 0,
        roiPer1kDiamonds: null,
        feasibility: 'impossible_this_month',
        actionSteps: [
          `Audit lại khung giờ LIVE, danh sách mạnh thường quân (top gifters) và lý do nghỉ sóng của @${c.id}.`,
          `Tháng sau Bậc nền của @${c.id} sẽ hạ xuống Bậc ${ev.currentTier} -> Tận dụng đây là "bàn đạp" để tháng sau TĂNG BẬC nhận ngay 4% (thay vì 2.5%)!`,
        ],
      });
    }
  }

  // Sort by priority weight then totalBonusGain desc
  const pWeight: Record<ActionRecommendation['priority'], number> = {
    critical: 1,
    high: 2,
    medium: 3,
    risk: 4,
    next_month: 5,
  };

  return recommendations.sort(
    (a, b) => pWeight[a.priority] - pWeight[b.priority] || b.totalBonusGain - a.totalBonusGain
  );
}
