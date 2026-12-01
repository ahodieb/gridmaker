// Named setups, one click away. Each preset lists every setting it cares
// about in full (not relying on DEFAULTS), so it keeps producing the same
// page even when the defaults change. The month is never part of a preset.

export const PRESETS = [
  {
    id: 'monthly-turned',
    label: 'Monthly, turned',
    title: 'Whole month on one A5, read sideways, ruled lines in the boxes (from the December 2026 test print)',
    settings: {
      // sheet & cut
      paper: 'A5',
      orientation: 'portrait',
      nbWidth: 89,
      nbHeight: 159,
      margin: 5,
      layout: 'auto',
      cutStyle: 'dashed',
      cutWidth: 0.2,
      cutColor: '#666666',
      roundCorners: true,
      cornerRadius: 5,
      cornerStyle: 'solid',
      cornerWidth: 0.2,
      cornerColor: '#666666',
      // calendar
      pageType: 'calendar',
      calView: 'month',
      weekStart: '1',
      monthStyle: 'grid',
      monthTwoSided: false,
      monthSplitAt: 'week',
      monthRowFit: 'fill',
      calTurn: 'ccw',
      calTitlePos: 'bottom',
      calTitleGap: 4,
      calBgColor: 'none',
      calPadding: 3,
      calLineColor: '#6b7b8c',
      calLineWidth: 0.15,
      calTextColor: '#333333',
      calGuide: 'lines',
      calGuideSpacing: 2.4,
      calGuideWidth: 0.1,
      calGuideColor: '#bdbbc3',
      calShadeWeekends: true,
      calWeekendFill: '#f3db5a',
    },
  },
];
