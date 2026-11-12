/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React, {useState, useEffect, useRef} from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  FlatList,
} from 'react-native';
import NfcManager from 'react-native-nfc-manager';
import {
  scanTagForEstablishment,
} from '../services/nfcService';
import {useTheme} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import {useNfcStore} from '../stores/useNfcStore';
import { useAppLifecycle } from '../hooks/useAppLifecycle';
import { canNfcStart, checkNfc, howToEnable } from '../utils/nfcUtils';

const NfcEstablishmentItem = ({establishment, onDelete, onScan}) => {
  const {colors} = useTheme();
  const swipeableRef = useRef(null);
  const longPressRef = useRef(false);

  const closeActions = () => swipeableRef.current?.close();

  const renderRightActions = () => (
    <View style={[styles.actions, {backgroundColor: colors.card}]}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Supprimer ${establishment.etablissement}`}
        style={styles.deleteButton}
        onPress={() => {
          closeActions();
          onDelete();
        }}>
        <Icon name="delete" size={20} color="#fff" />
        <Text style={styles.deleteText}>Supprimer</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      containerStyle={styles.swipeable}
      overshootRight={false}>
      <TouchableOpacity
        activeOpacity={1}
        accessibilityActions={[{name: 'delete', label: 'Supprimer'}]}
        accessibilityLabel={establishment.etablissement}
        accessibilityRole="button"
        onAccessibilityAction={({nativeEvent}) => {
          if (nativeEvent.actionName === 'delete') onDelete();
        }}
        onLongPress={() => {
          longPressRef.current = true;
          swipeableRef.current?.openRight();
        }}
        onPress={() => {
          if (longPressRef.current) return;
          onScan();
        }}
        onPressOut={() => {
          setTimeout(() => {
            longPressRef.current = false;
          }, 0);
        }}
        delayLongPress={400}
        style={[styles.establishmentButton, {backgroundColor: colors.secondary}]}>
        <Text numberOfLines={1} style={styles.establishmentText}>
          {establishment.etablissement}
        </Text>
      </TouchableOpacity>
    </Swipeable>
  );
};

function NfcScreen({withoutAddButton, containerStyle}) {
  const {colors} = useTheme();
  const isScanningRef = useRef(false);
  const [isNfcSupported, setIsNfcSupported] = useState(null); // null = en cours de vérification
  const {isAppResumed, resetIsAppResumed} = useAppLifecycle();
  const setIsNfcEnabled = useNfcStore(state => state.setIsNfcEnabled);
  const isNfcEnabled = useNfcStore(state => state.isNfcEnabled);
  const establishments = useNfcStore(state => state.establishments);
  const removeEstablishment = useNfcStore(state => state.removeEstablishment);

  useEffect(() => {
    checkNfc().then(({ isSupported, isEnabled }) => {
      setIsNfcEnabled(isEnabled);
      setIsNfcSupported(isSupported);
    });
    console.log('[NFC] isNfcEnabled:', isNfcEnabled);
    console.log('[NFC] isNfcSupported:', isNfcSupported);
    console.log('[NFC] isAppResumed:', isAppResumed);
    //resetIsAppResumed(); // On réinitialise l'état après l'avoir utilisé
  }, [isAppResumed]);

  const cleanupNfc = async () => {
    if (isScanningRef.current) {
      try {
        await NfcManager.cancelTechnologyRequest();
        console.log('Session NFC nettoyée');
      } catch (error) {
        console.log('Annulation NFC ignorée:', error);
      }
      isScanningRef.current = false;
    }
  };
  /**
   * Permet de supprimer un établissement de la liste
   */
  const deleteEstablishment = url => {
    removeEstablishment(url);
    console.log('Établissement supprimé, url:', url);
  };
  const renderItem = ({item}) => (
    <NfcEstablishmentItem
      establishment={item}
      onDelete={() => deleteEstablishment(item.url)}
      onScan={async () => {
        const canStart = await canNfcStart();
        scanTagForEstablishment(item.url, item.numeroId, canStart);
      }}
    />
  );

  // En cours de vérification
  if (isNfcSupported === null) {
    return (
      <View style={styles.container}>
        <Text style={[styles.text, { color: colors.text }]}>Vérification du support NFC...</Text>
      </View>
    );
  }

  // NFC non supporté
  if (!isNfcSupported) {
    return (
      <View style={styles.container}>
        <Text style={[styles.text, { color: colors.text }]}>
          NFC non supporté sur cet appareil.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, {backgroundColor: colors.background}, containerStyle]}>
      {!withoutAddButton && (
        <TouchableOpacity style={styles.header} onPress={howToEnable}>
          <Icon name="cellphone-nfc" color={colors.text} size={30} />
          <Text style={[styles.cardTitle, {color: colors.text}]}>NFC</Text>
        </TouchableOpacity>
      )}
      <View style={styles.card}>
        {establishments.length > 0 ? (
          <FlatList
            data={establishments}
            renderItem={renderItem}
            keyExtractor={item => item.url}
            extraData={establishments}
          />
        ) : (
          <Text style={[styles.emptyText, {color: colors.text, marginTop: 15}]}>
            Authentifiez-vous en toute sécurité via votre carte NFC. Scannez le
            QR code de votre établissement et suivez les instructions.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  qrButton: {
    position: 'absolute',
    top: 15,
    left: 20,
    padding: 10,
    width: 50,
    height: 50,
    borderRadius: 50,
  },
  card: {
    borderRadius: 8,
    marginTop: 10,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  establishmentButton: {
    justifyContent: 'center',
    minHeight: 56,
    paddingHorizontal: 15,
  },
  establishmentText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    color: '#fff',
  },
  swipeable: {
    borderRadius: 12,
    marginVertical: 4,
    overflow: 'hidden',
  },
  actions: {
    flexDirection: 'row',
  },
  deleteButton: {
    alignItems: 'center',
    backgroundColor: '#B42318',
    gap: 6,
    justifyContent: 'center',
    width: 92,
  },
  deleteText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 16,
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wrapper: {},
});

export default React.memo(NfcScreen);
