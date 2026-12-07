# MacroBusiness kestirmesini (iOS Shortcuts) plist olarak üretir.
# Girdi (URL ile gelen metin): {"baslik":..,"zaman":"2026-12-08 21:30","not":..,"alarm":"1"/"0"}
import plistlib, uuid, sys
U = lambda: str(uuid.uuid4()).upper()
def cikti(uid, ad):  # önceki eylemin çıktısı (sihirli değişken)
    return {'Value': {'OutputUUID': uid, 'Type': 'ActionOutput', 'OutputName': ad}, 'WFSerializationType': 'WFTextTokenAttachment'}
def metin(uid, ad):  # metin alanına gömülü değişken
    return {'Value': {'string': '￼', 'attachmentsByRange': {'{0, 1}': {'OutputUUID': uid, 'Type': 'ActionOutput', 'OutputName': ad}}}, 'WFSerializationType': 'WFTextTokenString'}
girdi = {'Value': {'Type': 'ExtensionInput'}, 'WFSerializationType': 'WFTextTokenAttachment'}
D = U(); eylem = []
eylem.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.detect.dictionary',
              'WFWorkflowActionParameters': {'UUID': D, 'WFInput': girdi}})
deger = {}
for anahtar, ad in [('baslik', 'Başlık'), ('zaman', 'Zaman'), ('not', 'Not'), ('alarm', 'Alarm')]:
    u = U(); deger[anahtar] = (u, ad)
    eylem.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.getvalueforkey',
                  'WFWorkflowActionParameters': {'UUID': u, 'CustomOutputName': ad, 'WFGetDictionaryValueType': 'Value',
                                                 'WFDictionaryKey': anahtar, 'WFInput': cikti(D, 'Sözlük')}})
R = U()
eylem.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.addnewreminder',
              'WFWorkflowActionParameters': {'UUID': R, 'WFCalendarItemTitle': metin(*deger['baslik']),
                                             'WFAlertEnabled': 'Alert', 'WFAlertCustomTime': metin(*deger['zaman']),
                                             'WFCalendarItemNotes': metin(*deger['not'])}})
ALARM = len(sys.argv) > 2 and sys.argv[2] == 'alarm'
if ALARM:
    G = U()
    eylem.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.conditional',
                  'WFWorkflowActionParameters': {'GroupingIdentifier': G, 'WFControlFlowMode': 0, 'WFCondition': 4,
                                                 'WFInput': {'Type': 'Variable', 'Variable': cikti(*deger['alarm'])},
                                                 'WFConditionalActionString': '1'}})
    eylem.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.alarm.create',
                  'WFWorkflowActionParameters': {'WFTime': metin(*deger['zaman']), 'WFLabel': metin(*deger['baslik'])}})
    eylem.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.conditional',
                  'WFWorkflowActionParameters': {'GroupingIdentifier': G, 'WFControlFlowMode': 2}})
kestirme = {
    'WFWorkflowActions': eylem,
    'WFWorkflowClientVersion': '2607.0.2', 'WFWorkflowMinimumClientVersion': 900, 'WFWorkflowMinimumClientVersionString': '900',
    'WFWorkflowHasShortcutInputVariables': True,
    'WFWorkflowIcon': {'WFWorkflowIconStartColor': 255, 'WFWorkflowIconGlyphNumber': 59446},
    'WFWorkflowImportQuestions': [], 'WFWorkflowInputContentItemClasses': ['WFStringContentItem'],
    'WFWorkflowOutputContentItemClasses': [], 'WFWorkflowTypes': [], 'WFQuickActionSurfaces': [],
    'WFWorkflowHasOutputFallback': False, 'WFWorkflowNoInputBehavior': {'Name': 'WFWorkflowNoInputBehaviorShowError', 'Parameters': {'Error': 'Bu kestirme kendi başına çalışmaz. MacroBusiness uygulamasında Hatırlat ekranından bir hatırlatıcı kaydedin ya da kurulumdaki Deneme düğmesine dokunun.'}},
}
with open(sys.argv[1], 'wb') as f: plistlib.dump(kestirme, f, fmt=plistlib.FMT_BINARY)
print('yazıldı', sys.argv[1], len(eylem), 'eylem')
