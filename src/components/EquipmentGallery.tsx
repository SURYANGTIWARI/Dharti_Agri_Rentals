import { useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { Card } from '@/components/ui/card'

export interface EquipmentItem {
  id: 'tractor-rotavator' | 'seed-drill' | 'combine-harvester' | 'straw-reaper' | 'small-tools'
  title: string
  titleHi: string
  shortLabel: string
  shortLabelHi: string
  description: string
  descriptionHi: string
  pricePill: string
  pricePillHi: string
  priceDetail: string
  priceDetailHi: string
  image: string
  imageAlt: string
}

const EQUIPMENT_ITEMS: EquipmentItem[] = [
  {
    id: 'tractor-rotavator',
    title: 'Tractor + Rotavator',
    titleHi: 'ट्रैक्टर + रोटावेटर',
    shortLabel: 'Tractor + Rotavator',
    shortLabelHi: 'ट्रैक्टर + रोटावेटर',
    description:
      'Powerful tractor and rotavator service for field preparation, including an operator and diesel.',
    descriptionHi: 'खेत की तैयारी के लिए ऑपरेटर और डीजल सहित ट्रैक्टर और रोटावेटर सेवा।',
    pricePill: '₹1,000/hour',
    pricePillHi: '₹1,000/घंटा',
    priceDetail: '₹1,000/hour (including operator and diesel).',
    priceDetailHi: '₹1,000/घंटा (ऑपरेटर और डीजल सहित)।',
    image: '/equipment/tractor-rotavator.jpg',
    imageAlt: 'Indian agricultural tractor attached to a rotavator working in a green field',
  },
  {
    id: 'seed-drill',
    title: 'Seed Drill',
    titleHi: 'सीड ड्रिल',
    shortLabel: 'Seed Drill',
    shortLabelHi: 'सीड ड्रिल',
    description: 'Efficient seed sowing equipment for accurate and uniform planting.',
    descriptionHi: 'सटीक और एक समान बुवाई के लिए सीड ड्रिल (हमारे ट्रैक्टर व ऑपरेटर सहित)।',
    pricePill: '₹900/acre',
    pricePillHi: '₹900/एकड़',
    priceDetail: '₹900/acre.',
    priceDetailHi: '₹900/एकड़।',
    image: '/equipment/seed-drill.jpg',
    imageAlt: 'Seed drill attached to a tractor operating in an Indian agricultural field',
  },
  {
    id: 'combine-harvester',
    title: 'Combine Harvester',
    titleHi: 'कंबाइन हार्वेस्टर',
    shortLabel: 'Combine Harvester',
    shortLabelHi: 'कंबाइन हार्वेस्टर',
    description:
      'Harvesting service designed to help farmers complete wheat harvesting efficiently.',
    descriptionHi: 'गेहूँ और सोयाबीन की तेज़ व साफ़ कटाई के लिए कंबाइन हार्वेस्टर सेवा।',
    pricePill: '₹2,000/acre',
    pricePillHi: '₹2,000/एकड़',
    priceDetail: '₹2,000/acre.',
    priceDetailHi: '₹2,000/एकड़।',
    image: '/equipment/combine-harvester.jpg',
    imageAlt: 'Combine harvester working in a golden Indian wheat field',
  },
  {
    id: 'straw-reaper',
    title: 'Straw Reaper (Bhusa Machine)',
    titleHi: 'स्ट्रॉ रीपर (भूसा मशीन)',
    shortLabel: 'Straw Reaper',
    shortLabelHi: 'स्ट्रॉ रीपर',
    description:
      'Turns leftover wheat stubble into clean cattle fodder (bhusa) right after harvesting — helping prevent stubble burning.',
    descriptionHi:
      'कटाई के तुरंत बाद खेत के डंठल से साफ़ भूसा बनाता है — पराली जलाने से बचाव।',
    pricePill: 'Ask for rate',
    pricePillHi: 'किराया पूछें',
    priceDetail: 'Ask for seasonal rate (Call or SMS).',
    priceDetailHi: 'सीज़नल किराये के लिए कॉल या SMS करें।',
    image: '/equipment/straw-reaper.jpg',
    imageAlt: 'Tractor pulling a straw reaper in a harvested golden wheat field near Indore',
  },
  {
    id: 'small-tools',
    title: 'Small Tools (Battery Sprayer / Water Pump)',
    titleHi: 'छोटे औजार (बैटरी स्प्रेयर / पानी पंप)',
    shortLabel: 'Small Tools',
    shortLabelHi: 'छोटे औजार',
    description: 'Useful small agricultural tools for spraying and water-pumping needs.',
    descriptionHi: 'छिड़काव और सिंचाई के लिए बैटरी स्प्रेयर व पानी खींचने का पंप।',
    pricePill: '₹300/day',
    pricePillHi: '₹300/दिन',
    priceDetail: '₹300/day.',
    priceDetailHi: '₹300/दिन (₹1,000 वापसी योग्य जमा)।',
    image: '/equipment/small-tools.jpg',
    imageAlt: 'Indian agricultural battery knapsack sprayer and portable water pump beside farmland',
  },
]

const TRANSITION = {
  duration: 0.42,
  ease: [0.22, 1, 0.36, 1] as const,
}

export function EquipmentGallery({ lang = 'en' }: { lang?: 'en' | 'hi' | 'mr' }) {
  const isHi = lang === 'hi'
  const [selectedId, setSelectedId] = useState<EquipmentItem['id']>('tractor-rotavator')

  const selected = EQUIPMENT_ITEMS.find((item) => item.id === selectedId) ?? EQUIPMENT_ITEMS[0]
  const compactItems = EQUIPMENT_ITEMS.filter((item) => item.id !== selected.id)

  return (
    <MotionConfig reducedMotion="user">
      <section id="equipment" className="mt-20 scroll-mt-10">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-green-900 dark:text-green-100">
            {isHi ? 'हमारे कृषि उपकरण' : 'Our Agricultural Equipment'}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-base text-green-700 dark:text-green-300">
            {isHi ? 'आपकी खेती की ज़रूरत के लिए उपलब्ध मशीनें देखें।' : 'Explore the machinery available for your farming needs.'}
          </p>
        </div>

        {/* Interactive Expanding Gallery */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
          {/* Selected Expanded Image — LEFT on desktop, TOP on tablet/mobile */}
          <motion.div
            key={selected.id}
            layoutId={`equip-panel-${selected.id}`}
            transition={TRANSITION}
            className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-green-200 dark:border-green-800 bg-green-100 dark:bg-green-900 shadow-sm lg:aspect-auto lg:h-[360px] lg:flex-[2.2] lg:min-w-0"
          >
            <img
              src={selected.image}
              alt={selected.imageAlt}
              className="h-full w-full object-cover object-center"
            />
            <span
              className="absolute right-3 top-3 inline-flex items-center rounded-full bg-green-900/90 px-3 py-1 text-xs font-semibold text-white shadow-sm ring-1 ring-white/20 backdrop-blur-xs whitespace-nowrap"
            >
              {isHi ? selected.pricePillHi : selected.pricePill}
            </span>
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent px-4 py-3"
              aria-hidden="true"
            >
              <span className="text-sm font-semibold text-white drop-shadow-xs">
                {isHi ? selected.shortLabelHi : selected.shortLabel}
              </span>
            </div>
          </motion.div>

          {/* Selected Details Panel — IMMEDIATELY RIGHT of selected image on desktop, BELOW on mobile */}
          <Card className="justify-center border-green-200 dark:border-green-800 bg-white dark:bg-slate-900/90 py-6 shadow-sm lg:h-[360px] lg:w-[270px] xl:w-[300px] lg:shrink-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={selected.id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-4 px-6"
              >
                <span className="inline-flex w-fit items-center rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800 dark:bg-green-900 dark:text-green-200">
                  {isHi ? 'चुनी हुई मशीन' : 'Selected Equipment'}
                </span>
                <h3 className="text-xl font-bold leading-snug text-green-900 dark:text-green-100">
                  {isHi ? selected.titleHi : selected.title}
                </h3>
                <p className="text-sm leading-relaxed text-green-700 dark:text-green-300">
                  {isHi ? selected.descriptionHi : selected.description}
                </p>
                <div className="border-t border-green-100 dark:border-green-800/80 pt-4">
                  <span className="block text-xs font-medium text-green-600 dark:text-green-400">
                    {isHi ? 'किराया दर' : 'Rental Charge'}
                  </span>
                  <span className="mt-1 block text-base font-bold text-green-900 dark:text-green-100">
                    {isHi ? selected.priceDetailHi : selected.priceDetail}
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          </Card>

          {/* Remaining 4 Compact Image Panels — RIGHT group on desktop, 2x2/4-col strip below on tablet/mobile */}
          <div
            className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 lg:flex lg:h-[360px] lg:flex-[2.2] lg:min-w-0"
            role="group"
            aria-label="Select agricultural equipment"
          >
            {compactItems.map((item) => (
              <motion.button
                key={item.id}
                type="button"
                layoutId={`equip-panel-${item.id}`}
                transition={TRANSITION}
                onClick={() => setSelectedId(item.id)}
                aria-label={`View ${isHi ? item.titleHi : item.title} — ${isHi ? item.pricePillHi : item.pricePill}`}
                aria-pressed={false}
                className="group relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-green-200 dark:border-green-800 bg-green-100 dark:bg-green-900 text-left shadow-sm transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 cursor-pointer lg:aspect-auto lg:h-full lg:flex-1 lg:min-w-0"
              >
                <img
                  src={item.image}
                  alt={item.imageAlt}
                  className="h-full w-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-105"
                />
                <span className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2 inline-flex items-center rounded-full bg-green-900/90 px-1.5 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-[11px] font-semibold leading-tight text-white shadow-sm ring-1 ring-white/20 backdrop-blur-xs whitespace-nowrap">
                  {isHi ? item.pricePillHi : item.pricePill}
                </span>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-2 py-2 sm:px-2.5 sm:py-2.5">
                  <span className="block truncate text-[11px] sm:text-xs font-semibold text-white">
                    {isHi ? item.shortLabelHi : item.shortLabel}
                  </span>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </section>
    </MotionConfig>
  )
}
