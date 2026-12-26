import { useState } from 'react'
import { AlertTriangle, Loader2, LocateFixed, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  SERVICE_RADIUS_KM,
  SERVICE_VILLAGES,
  findNearestServiceVillage,
  getVillageDisplayName,
} from '@/lib/scheduling'
import { useFarmer } from '@/store/FarmerContext'

type GeoState =
  | { status: 'idle' }
  | { status: 'locating' }
  | { status: 'denied'; message: string }
  | { status: 'outside'; distanceFromHubKm: number; nearestName: string }

export function LocationPromptModal() {
  const {
    lang,
    selectedVillage,
    locationModalOpen,
    setLocationModalOpen,
    chooseVillage,
    dismissLocationModal,
  } = useFarmer()

  const [geoState, setGeoState] = useState<GeoState>({ status: 'idle' })
  const [manualMode, setManualMode] = useState(false)
  const [pickedVillage, setPickedVillage] = useState(selectedVillage)

  const isHi = lang === 'hi'

  const handleRequestLocation = () => {
    if (!navigator.geolocation) {
      setGeoState({
        status: 'denied',
        message: isHi
          ? 'इस ब्राउज़र में लोकेशन उपलब्ध नहीं है। कृपया नीचे से अपना गाँव चुनें।'
          : 'Location is not available in this browser. Please select your village below.',
      })
      setManualMode(true)
      return
    }

    setGeoState({ status: 'locating' })
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const match = findNearestServiceVillage(pos.coords.latitude, pos.coords.longitude)
        if (match.withinServiceArea) {
          chooseVillage(match.village.name, 'auto')
          setGeoState({ status: 'idle' })
          setManualMode(false)
        } else {
          setPickedVillage(match.village.name)
          setGeoState({
            status: 'outside',
            distanceFromHubKm: match.distanceFromHubKm,
            nearestName: match.village.name,
          })
          setManualMode(true)
        }
      },
      () => {
        setGeoState({
          status: 'denied',
          message: isHi
            ? 'लोकेशन अनुमति नहीं मिली या लोकेशन नहीं मिल सकी। कृपया अपना गाँव हाथ से चुनें।'
            : 'Location permission was denied or unavailable. Please choose your village manually.',
        })
        setManualMode(true)
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    )
  }

  return (
    <Dialog
      open={locationModalOpen}
      onOpenChange={(open) => {
        if (!open) {
          setGeoState({ status: 'idle' })
          setManualMode(false)
          dismissLocationModal()
        } else {
          setLocationModalOpen(true)
        }
      }}
    >
      <DialogContent className="max-w-md border-green-200 dark:border-green-800">
        <DialogHeader>
          <div className="mb-1 flex size-11 items-center justify-center rounded-lg bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
            <MapPin className="size-5" />
          </div>
          <DialogTitle className="text-green-900 dark:text-green-100">
            {isHi ? 'अपना सेवा गाँव चुनें' : 'Find Your Nearest Service Village'}
          </DialogTitle>
          <DialogDescription className="text-green-700 dark:text-green-300">
            {isHi
              ? 'आपकी लोकेशन से हम पास की उपलब्ध मशीनें, गाँव तक आने-जाने का सही समय और स्थानीय मौसम अलर्ट दिखाते हैं।'
              : 'We use your location only to match the nearest service village near Indore, estimate accurate machine travel time, and show local farm alerts.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {geoState.status === 'denied' && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100"
            >
              <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{geoState.message}</span>
            </div>
          )}

          {geoState.status === 'outside' && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100"
            >
              <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                {isHi
                  ? `आप अभी इंदौर सेवा क्षेत्र (${SERVICE_RADIUS_KM} किमी) से बाहर हैं (~${geoState.distanceFromHubKm} किमी दूर)। कृपया नीचे से कोई सेवा गाँव चुनें।`
                  : `You appear to be outside our ${SERVICE_RADIUS_KM} km Indore service area (~${geoState.distanceFromHubKm} km away). Please select a service village manually below.`}
              </span>
            </div>
          )}

          <Button
            type="button"
            size="lg"
            onClick={handleRequestLocation}
            disabled={geoState.status === 'locating'}
            className="w-full h-12 bg-green-600 hover:bg-green-700 text-white font-semibold gap-2"
          >
            {geoState.status === 'locating' ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LocateFixed className="size-4" />
            )}
            <span>
              {geoState.status === 'locating'
                ? isHi
                  ? 'लोकेशन खोजी जा रही है...'
                  : 'Detecting nearest village...'
                : isHi
                  ? 'लोकेशन अनुमति दें'
                  : 'Allow Location'}
            </span>
          </Button>

          {!manualMode ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setManualMode(true)}
              className="w-full h-11 border-green-200 text-green-900 hover:bg-green-50 dark:border-green-800 dark:text-green-100"
            >
              {isHi ? 'गाँव खुद चुनें' : 'Choose Village Manually'}
            </Button>
          ) : (
            <div className="space-y-3 rounded-xl border border-green-200 bg-green-50/60 p-3.5 dark:border-green-800 dark:bg-green-950/50">
              <label
                htmlFor="manual-village-select"
                className="block text-sm font-medium text-green-900 dark:text-green-100"
              >
                {isHi ? 'सेवा गाँव चुनें' : 'Select service village'}
              </label>
              <select
                id="manual-village-select"
                value={pickedVillage}
                onChange={(e) => setPickedVillage(e.target.value)}
                className="h-11 w-full rounded-md border border-green-300 bg-white px-3 text-sm text-green-900 focus:outline-none focus:ring-2 focus:ring-green-500 dark:border-green-700 dark:bg-slate-900 dark:text-green-100"
              >
                {SERVICE_VILLAGES.map((v) => (
                  <option key={v.name} value={v.name}>
                    {getVillageDisplayName(v.name, lang)}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                size="lg"
                onClick={() => chooseVillage(pickedVillage, 'manual')}
                className="w-full h-11 bg-green-600 hover:bg-green-700 text-white font-semibold"
              >
                {isHi ? 'यह गाँव चुनें' : 'Confirm Village'}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
