import type { MediaAsset, ServicePlan, AppState, DisplayInfo } from './types'

export const GROUP_COLORS = {
  intro: '#06B6D4', // Teal / Cyan
  chorus: '#EF4444', // Coral-Red
  verse: '#3B82F6', // Sky Blue
  outro: '#22C55E' // Emerald Green
} as const

export const DEFAULT_MEDIA_LIBRARY: MediaAsset[] = [
  {
    id: 'preset-aurora-spectrum',
    name: 'Aurora Spectrum',
    type: 'gradient',
    src: 'aurora-spectrum',
    preset: 'aurora-spectrum',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  },
  {
    id: 'preset-indigo-horizon',
    name: 'Indigo Horizon',
    type: 'gradient',
    src: 'indigo-horizon',
    preset: 'indigo-horizon',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  },
  {
    id: 'preset-ember-glow',
    name: 'Ember Glow',
    type: 'gradient',
    src: 'ember-glow',
    preset: 'ember-glow',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  },
  {
    id: 'preset-emerald-mist',
    name: 'Emerald Mist',
    type: 'gradient',
    src: 'emerald-mist',
    preset: 'emerald-mist',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  },
  {
    id: 'preset-midnight-beams',
    name: 'Midnight Beams',
    type: 'gradient',
    src: 'midnight-beams',
    preset: 'midnight-beams',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  },
  {
    id: 'preset-velvet-dusk',
    name: 'Velvet Dusk',
    type: 'gradient',
    src: 'velvet-dusk',
    preset: 'velvet-dusk',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  }
]

export const DEFAULT_SERVICE_PLANS: ServicePlan[] = [
  {
    id: 'plan-sun-nov-30',
    name: 'Sunday Morning Worship',
    dateLabel: 'Sun, Nov 30',
    items: [
      {
        id: 'item-announcements',
        title: 'ANNOUNCEMENTS',
        section: 'pre-service',
        type: 'announcement',
        accentColor: '#06B6D4',
        arrangements: ['Default', 'Short'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'ann-intro',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'ann-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-indigo-horizon',
                label: 'Indigo Horizon',
                cue: 'BG'
              },
              {
                id: 'ann-1',
                kind: 'lyric',
                index: 2,
                lines: ['WELCOME HOME', 'SUNDAY MORNING SERVICE']
              },
              {
                id: 'ann-2',
                kind: 'lyric',
                index: 3,
                lines: ['COFFEE & FELLOWSHIP', 'LOBBY OPENS AT 9:30 AM']
              },
              { id: 'ann-b1', kind: 'blank', index: 4, lines: [] }
            ]
          },
          {
            id: 'ann-events',
            label: 'CHORUS',
            color: GROUP_COLORS.chorus,
            slides: [
              {
                id: 'ann-3',
                kind: 'lyric',
                index: 5,
                lines: ['COMMUNITY GROUPS', 'SIGN UP AT THE CONNECT DESK']
              },
              {
                id: 'ann-4',
                kind: 'lyric',
                index: 6,
                lines: ['MIDWEEK GATHERING', 'WEDNESDAY AT 7:00 PM']
              },
              {
                id: 'ann-5',
                kind: 'lyric',
                index: 7,
                lines: ['SERVE TEAMS', 'JOIN US THIS SEASON']
              },
              { id: 'ann-b2', kind: 'blank', index: 8, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-countdown',
        title: 'COUNTDOWN',
        section: 'pre-service',
        type: 'countdown',
        accentColor: '#06B6D4',
        arrangements: ['5 Min', '3 Min'],
        activeArrangement: '5 Min',
        groups: [
          {
            id: 'cd-main',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'cd-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-midnight-beams',
                label: 'Midnight Beams',
                cue: 'BG'
              },
              {
                id: 'cd-1',
                kind: 'lyric',
                index: 2,
                lines: ['SERVICE BEGINS SHORTLY', 'PLEASE FIND YOUR SEAT']
              },
              {
                id: 'cd-2',
                kind: 'lyric',
                index: 3,
                lines: ['GOOD MORNING', 'GLAD YOU ARE HERE']
              },
              { id: 'cd-b1', kind: 'blank', index: 4, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-opening-praise',
        title: 'Morning Light',
        section: 'worship',
        type: 'song',
        accentColor: '#3B82F6',
        arrangements: ['Default', 'Acoustic'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'ml-intro',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'ml-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-ember-glow',
                label: 'Ember Glow',
                cue: 'BG'
              },
              {
                id: 'ml-1',
                kind: 'lyric',
                index: 2,
                lines: ['SUNRISE BREAKING', 'THROUGH THE MORNING SKY']
              },
              {
                id: 'ml-2',
                kind: 'lyric',
                index: 3,
                lines: ['LIFT YOUR VOICES', 'SING A SONG OF PRAISE']
              },
              { id: 'ml-b1', kind: 'blank', index: 4, lines: [] }
            ]
          },
          {
            id: 'ml-chorus',
            label: 'CHORUS',
            color: GROUP_COLORS.chorus,
            slides: [
              {
                id: 'ml-3',
                kind: 'lyric',
                index: 5,
                lines: ['SHINING BRIGHTER', 'EVERY STEP WE TAKE']
              },
              {
                id: 'ml-4',
                kind: 'lyric',
                index: 6,
                lines: ['HOPE IS RISING', 'IN THIS PLACE TODAY']
              },
              { id: 'ml-b2', kind: 'blank', index: 7, lines: [] },
              { id: 'ml-b3', kind: 'blank', index: 8, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-goodbye-yesterday',
        title: 'Goodbye Yesterday',
        section: 'worship',
        type: 'song',
        accentColor: '#EF4444',
        arrangements: ['Default', 'Master'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'gy-intro',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'gy-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-aurora-spectrum',
                label: 'Aurora Spectrum',
                cue: 'BG'
              },
              {
                id: 'gy-1',
                kind: 'lyric',
                index: 2,
                lines: ['STEPPING OUT OF SHADOWS', 'INTO BRIGHTER SKIES']
              },
              {
                id: 'gy-2',
                kind: 'lyric',
                index: 3,
                lines: ['EVERY SEASON TURNING', 'NEW MERCY ARRIVES']
              },
              {
                id: 'gy-b1',
                kind: 'blank',
                index: 4,
                lines: []
              }
            ]
          },
          {
            id: 'gy-chorus',
            label: 'CHORUS',
            color: GROUP_COLORS.chorus,
            slides: [
              {
                id: 'gy-3',
                kind: 'lyric',
                index: 5,
                lines: ['TURNING UP THE VOLUME', 'LEAVING FEAR BEHIND']
              },
              {
                id: 'gy-4',
                kind: 'lyric',
                index: 6,
                lines: ['GOODBYE YESTERDAY', "I'M LIVING IN THE LIGHT OF A NEW DAY"]
              },
              {
                id: 'gy-5',
                kind: 'lyric',
                index: 7,
                lines: ['GRACE HAS MADE A WAY', 'MY HEART IS WIDE AWAKE']
              },
              {
                id: 'gy-b2',
                kind: 'blank',
                index: 8,
                lines: []
              }
            ]
          },
          {
            id: 'gy-verse2',
            label: 'VERSE 2 / BRIDGE',
            color: GROUP_COLORS.verse,
            slides: [
              {
                id: 'gy-6',
                kind: 'lyric',
                index: 9,
                lines: ['LOOKING TO THE FUTURE', 'PROMISE IN MY VIEW']
              },
              {
                id: 'gy-7',
                kind: 'lyric',
                index: 10,
                lines: ['JOY IS NOW MY ANCHOR', 'ALL THINGS ARE MADE NEW']
              },
              {
                id: 'gy-b3',
                kind: 'blank',
                index: 11,
                lines: []
              },
              {
                id: 'gy-b4',
                kind: 'blank',
                index: 12,
                lines: []
              }
            ]
          },
          {
            id: 'gy-outro',
            label: 'OUTRO / TAG',
            color: GROUP_COLORS.outro,
            slides: [
              {
                id: 'gy-8',
                kind: 'lyric',
                index: 13,
                lines: ['WALKING IN THE MORNING', 'NEVER LOOKING BACK']
              },
              {
                id: 'gy-9',
                kind: 'lyric',
                index: 14,
                lines: ['NEW DAY HAS BEGUN', 'OH, THE LIGHT HAS WON']
              },
              {
                id: 'gy-b5',
                kind: 'blank',
                index: 15,
                lines: []
              },
              {
                id: 'gy-b6',
                kind: 'blank',
                index: 16,
                lines: []
              }
            ]
          }
        ]
      },
      {
        id: 'item-ever-faithful',
        title: 'Ever Faithful',
        section: 'worship',
        type: 'song',
        accentColor: '#22C55E',
        arrangements: ['Default', 'Master'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'ef-intro',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'ef-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-emerald-mist',
                label: 'Emerald Mist',
                cue: 'BG'
              },
              {
                id: 'ef-1',
                kind: 'lyric',
                index: 2,
                lines: ['THROUGH EVERY VALLEY', 'YOUR HAND IS STEADY']
              },
              {
                id: 'ef-2',
                kind: 'lyric',
                index: 3,
                lines: ['QUIET STILLNESS', 'PEACE LIKE A RIVER']
              },
              { id: 'ef-b1', kind: 'blank', index: 4, lines: [] }
            ]
          },
          {
            id: 'ef-chorus',
            label: 'CHORUS',
            color: GROUP_COLORS.chorus,
            slides: [
              {
                id: 'ef-3',
                kind: 'lyric',
                index: 5,
                lines: ['EVER FAITHFUL', 'ANCHOR FOR MY SOUL']
              },
              {
                id: 'ef-4',
                kind: 'lyric',
                index: 6,
                lines: ['ALWAYS NEAR ME', 'HOLDING EVERYTHING']
              },
              { id: 'ef-b2', kind: 'blank', index: 7, lines: [] },
              { id: 'ef-b3', kind: 'blank', index: 8, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-still-water',
        title: 'Still Water',
        section: 'worship',
        type: 'song',
        accentColor: '#3B82F6',
        arrangements: ['Default', 'Short'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'sw-intro',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'sw-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-velvet-dusk',
                label: 'Velvet Dusk',
                cue: 'BG'
              },
              {
                id: 'sw-1',
                kind: 'lyric',
                index: 2,
                lines: ['CALM THE STORM', 'REST IN QUIET GRACE']
              },
              {
                id: 'sw-2',
                kind: 'lyric',
                index: 3,
                lines: ['BREATHE IN MERCY', 'LET THE WORRIES FADE']
              },
              { id: 'sw-b1', kind: 'blank', index: 4, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-transition',
        title: 'Transition Bump',
        section: 'worship',
        type: 'transition',
        accentColor: '#06B6D4',
        arrangements: ['Default'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'tr-main',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'tr-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-indigo-horizon',
                label: 'Indigo Horizon',
                cue: 'BG'
              },
              { id: 'tr-b1', kind: 'blank', index: 2, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-welcome',
        title: 'Welcome & Greeting',
        section: 'message',
        type: 'announcement',
        accentColor: '#22C55E',
        arrangements: ['Default'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'wl-main',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'wl-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-aurora-spectrum',
                label: 'Aurora Spectrum',
                cue: 'BG'
              },
              {
                id: 'wl-1',
                kind: 'lyric',
                index: 2,
                lines: ['WELCOME TO CHURCH', 'WE ARE SO GLAD YOU JOINED US']
              },
              {
                id: 'wl-2',
                kind: 'lyric',
                index: 3,
                lines: ['NEW HERE?', 'CONNECT CARD IN THE SEATBACK']
              },
              { id: 'wl-b1', kind: 'blank', index: 4, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-sermon-slides',
        title: 'Sermon Slides',
        section: 'message',
        type: 'sermon',
        accentColor: '#3B82F6',
        arrangements: ['Default', 'Master'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'sm-main',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'sm-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-midnight-beams',
                label: 'Midnight Beams',
                cue: 'BG'
              },
              {
                id: 'sm-1',
                kind: 'lyric',
                index: 2,
                lines: ['WALKING FORWARD', 'PART 2: RENEWED PERSPECTIVE']
              },
              {
                id: 'sm-2',
                kind: 'lyric',
                index: 3,
                lines: ['1. RELEASE THE PAST', 'MAKE ROOM FOR WHAT IS NEXT']
              },
              {
                id: 'sm-3',
                kind: 'lyric',
                index: 4,
                lines: ['2. LIVE WITH GRATITUDE', 'NOTICE GRACE EVERY MORNING']
              }
            ]
          },
          {
            id: 'sm-pts',
            label: 'VERSE 2 / BRIDGE',
            color: GROUP_COLORS.verse,
            slides: [
              {
                id: 'sm-4',
                kind: 'lyric',
                index: 5,
                lines: ['3. BUILD IN COMMUNITY', 'YOU WERE NEVER MEANT TO WALK ALONE']
              },
              { id: 'sm-b1', kind: 'blank', index: 6, lines: [] },
              { id: 'sm-b2', kind: 'blank', index: 7, lines: [] },
              { id: 'sm-b3', kind: 'blank', index: 8, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-scripture',
        title: 'Scripture Reading',
        section: 'message',
        type: 'scripture',
        accentColor: '#3B82F6',
        arrangements: ['Default'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'sc-main',
            label: 'VERSE 2 / BRIDGE',
            color: GROUP_COLORS.verse,
            slides: [
              {
                id: 'sc-1',
                kind: 'lyric',
                index: 1,
                lines: ['LAMENTATIONS 3:22-23', 'GREAT IS YOUR FAITHFULNESS']
              },
              {
                id: 'sc-2',
                kind: 'lyric',
                index: 2,
                lines: ['NEW EVERY MORNING', 'COMPASSIONS NEVER FAIL']
              },
              { id: 'sc-b1', kind: 'blank', index: 3, lines: [] },
              { id: 'sc-b2', kind: 'blank', index: 4, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-response-song',
        title: 'Quiet Response',
        section: 'message',
        type: 'song',
        accentColor: '#22C55E',
        arrangements: ['Default'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'qr-main',
            label: 'OUTRO / TAG',
            color: GROUP_COLORS.outro,
            slides: [
              {
                id: 'qr-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-emerald-mist',
                label: 'Emerald Mist',
                cue: 'BG'
              },
              {
                id: 'qr-1',
                kind: 'lyric',
                index: 2,
                lines: ['SPEAK TO MY HEART', 'I AM LISTENING']
              },
              {
                id: 'qr-2',
                kind: 'lyric',
                index: 3,
                lines: ['LEAD ME FORWARD', 'IN YOUR PEACE']
              },
              { id: 'qr-b1', kind: 'blank', index: 4, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-offering',
        title: 'Offering & Generosity',
        section: 'closing',
        type: 'announcement',
        accentColor: '#22C55E',
        arrangements: ['Default'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'of-main',
            label: 'OUTRO / TAG',
            color: GROUP_COLORS.outro,
            slides: [
              {
                id: 'of-1',
                kind: 'lyric',
                index: 1,
                lines: ['GIVING & GENEROSITY', 'THANK YOU FOR YOUR SUPPORT']
              },
              {
                id: 'of-2',
                kind: 'lyric',
                index: 2,
                lines: ['GIVE ONLINE OR IN PERSON', 'CONNECT DESK HAS DETAILS']
              },
              { id: 'of-b1', kind: 'blank', index: 3, lines: [] },
              { id: 'of-b2', kind: 'blank', index: 4, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-closing-ann',
        title: 'Closing Announcements',
        section: 'closing',
        type: 'announcement',
        accentColor: '#06B6D4',
        arrangements: ['Default'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'ca-main',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'ca-1',
                kind: 'lyric',
                index: 1,
                lines: ['HAVE A GREAT WEEK', 'SEE YOU NEXT SUNDAY']
              },
              { id: 'ca-b1', kind: 'blank', index: 2, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-outro-walkout',
        title: 'Outro / Walkout',
        section: 'closing',
        type: 'media',
        accentColor: '#06B6D4',
        arrangements: ['Default'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'ow-main',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'ow-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-aurora-spectrum',
                label: 'Aurora Spectrum',
                cue: 'BG'
              },
              {
                id: 'ow-1',
                kind: 'lyric',
                index: 2,
                lines: ['THANK YOU FOR COMING', 'GO IN PEACE']
              },
              { id: 'ow-b1', kind: 'blank', index: 3, lines: [] }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'plan-wed-midweek',
    name: 'Wednesday Night Gathering',
    dateLabel: 'Wed, Dec 3',
    items: [
      {
        id: 'item-wed-welcome',
        title: 'Midweek Welcome',
        section: 'pre-service',
        type: 'announcement',
        accentColor: '#06B6D4',
        arrangements: ['Default'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'ww-main',
            label: 'INTRO / MEDIA',
            color: GROUP_COLORS.intro,
            slides: [
              {
                id: 'ww-m1',
                kind: 'media',
                index: 1,
                lines: [],
                mediaId: 'preset-velvet-dusk',
                label: 'Velvet Dusk',
                cue: 'BG'
              },
              {
                id: 'ww-1',
                kind: 'lyric',
                index: 2,
                lines: ['WEDNESDAY NIGHT', 'WORSHIP & PRAYER']
              },
              { id: 'ww-b1', kind: 'blank', index: 3, lines: [] }
            ]
          }
        ]
      },
      {
        id: 'item-wed-song',
        title: 'Goodbye Yesterday',
        section: 'worship',
        type: 'song',
        accentColor: '#EF4444',
        arrangements: ['Default', 'Acoustic'],
        activeArrangement: 'Default',
        groups: [
          {
            id: 'wgy-chorus',
            label: 'CHORUS',
            color: GROUP_COLORS.chorus,
            slides: [
              {
                id: 'wgy-1',
                kind: 'lyric',
                index: 1,
                lines: ['GOODBYE YESTERDAY', "I'M LIVING IN THE LIGHT OF A NEW DAY"]
              },
              {
                id: 'wgy-2',
                kind: 'lyric',
                index: 2,
                lines: ['GRACE HAS MADE A WAY', 'MY HEART IS WIDE AWAKE']
              }
            ]
          }
        ]
      }
    ]
  }
]

/** Compute the next non-empty lyric slide lines after (itemId, slideId). */
export function deriveNextSlideLines(
  plans: ServicePlan[],
  planId: string,
  itemId: string | null,
  slideId: string | null
): string[] {
  if (!itemId || !slideId) return []
  const plan = plans.find((p) => p.id === planId) ?? plans[0]
  if (!plan) return []
  const item = plan.items.find((i) => i.id === itemId)
  if (!item) return []

  const lyricSlides = item.groups.flatMap((g) => g.slides.filter((s) => s.kind === 'lyric' && s.lines.length > 0))
  const currentIndex = lyricSlides.findIndex((s) => s.id === slideId)
  if (currentIndex === -1 || currentIndex >= lyricSlides.length - 1) return []
  return lyricSlides[currentIndex + 1].lines
}

export function createInitialAppState(
  servicePlans: ServicePlan[],
  mediaLibrary: MediaAsset[],
  displays: DisplayInfo[]
): AppState {
  const activePlan = servicePlans[0] ?? DEFAULT_SERVICE_PLANS[0]
  const defaultItem =
    activePlan.items.find((i) => i.id === 'item-goodbye-yesterday') ?? activePlan.items[0]
  const defaultMedia = mediaLibrary[0] ?? DEFAULT_MEDIA_LIBRARY[0]

  const defaultChorusSlide =
    defaultItem.groups
      .flatMap((g) => g.slides.map((s) => ({ slide: s, group: g })))
      .find((x) => x.slide.id === 'gy-4') ??
    defaultItem.groups
      .flatMap((g) => g.slides.map((s) => ({ slide: s, group: g })))
      .find((x) => x.slide.kind === 'lyric')

  const nextSlideLines = deriveNextSlideLines(
    servicePlans,
    activePlan.id,
    defaultItem.id,
    defaultChorusSlide?.slide.id ?? null
  )

  return {
    activePlanId: activePlan.id,
    activeItemId: defaultItem.id,
    activeMode: 'show',
    liveState: {
      backgroundLayer: {
        mediaId: defaultMedia.id,
        type: defaultMedia.type,
        src: defaultMedia.src,
        preset: defaultMedia.preset,
        loop: defaultMedia.loop,
        muted: defaultMedia.muted,
        label: defaultMedia.name
      },
      lyricLayer: {
        itemId: defaultChorusSlide ? defaultItem.id : null,
        slideId: defaultChorusSlide?.slide.id ?? null,
        lines: defaultChorusSlide?.slide.lines ?? [],
        groupLabel: defaultChorusSlide?.group.label,
        groupColor: defaultChorusSlide?.group.color
      },
      nextSlideLines,
      propsVisible: false,
      stageMessage: null,
      streamStyle: 'fullscreen',
      streamBgMode: 'solid',
      clearFlags: {
        mediaCleared: false,
        slideCleared: false,
        audioCleared: false
      },
      revision: 1
    },
    outputs: {
      main: { enabled: false, displayId: null, frozen: false, identifyActive: false },
      stream: { enabled: false, displayId: null, frozen: false, identifyActive: false },
      stage: { enabled: false, displayId: null, frozen: false, identifyActive: false }
    },
    servicePlans,
    mediaLibrary,
    displays,
    alwaysOnTop: true
  }
}
