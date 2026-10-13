import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Alert,
  TouchableOpacity,
  Modal,
  TextInput,
} from 'react-native';
import React, {useState, useEffect} from 'react';
import {useTheme} from '@react-navigation/native';
import {CountdownCircleTimer} from 'react-native-countdown-circle-timer';
import {storage} from '../utils/storage';
import {Totp} from '../utils/totp';
import RenderTotp from '../components/RenderTotp';
import {useTotpStore} from '../stores/useTotpStore';
import MaterialIcon from 'react-native-vector-icons/MaterialIcons';
import { getHelpByKey } from '../data/helpData';

// Methods
const getTotpObjects = () => {
  const raw = storage.getString('totpObjects');
  return raw ? JSON.parse(raw) : {};
};
// Calculer le temps restant jusqu'à la prochaine tranche de 30 secondes
const getTimeToNextPeriod = () => {
  const now = Math.floor(Date.now() / 1000); // Temps UNIX en secondes
  const period = 30; // Durée d'une période TOTP (correspond à totp.options.step)
  const secondsElapsed = now % period;
  return period - secondsElapsed;
};

const TotpSeparator = () => {
  const {colors} = useTheme();

  return <View style={[styles.separator, {backgroundColor: colors.border}]} />;
};

// Component
const TotpScreen = ({withoutAddButton, containerStyle}) => {
  const {colors} = useTheme();
  const totpObjects = useTotpStore(state => state.totpObjects);
  const removeTotp = useTotpStore(state => state.removeTotp);
  const renameTotp = useTotpStore(state => state.renameTotp);
  const [codes, setCodes] = useState({});
  const [totpToRename, setTotpToRename] = useState(null);
  const [newName, setNewName] = useState('');
  const displayTimer = Object.keys(totpObjects).length > 0;

  // Générer et MAJ les codes TOTP pour toutes les clés secrètes
  useEffect(() => {
    const updateCodes = () => {
      const newCodes = {};
      Object.keys(totpObjects).forEach(secret => {
        newCodes[secret] = Totp.token(secret, totpObjects[secret]);
      });
      setCodes(newCodes);
    };
    updateCodes();

    const timeToNext = getTimeToNextPeriod() * 1000;
    const timeout = setTimeout(() => {
      updateCodes(); // Mise à jour à la prochaine tranche
    }, timeToNext);

    return () => clearTimeout(timeout);
  }, [totpObjects]);

  const onDelete = secret => {
    Alert.alert(
      'Supprimer le code ?',
      'Voulez-vous vraiment supprimer ce code ?',
      [
        {
          text: 'Annuler',
          style: 'cancel',
        },
        {
          text: 'Supprimer',
          onPress: () => {
            removeTotp(secret);
          },
        },
      ],
    );
  };

  const howToEnable = () => {
    const data = getHelpByKey('totp');
    if (data) {
      Alert.alert(data.title, data.content)
    }
  }

  const openRename = (key, name) => {
    setTotpToRename(key);
    setNewName(name);
  };

  const confirmRename = () => {
    const name = newName.trim();
    if (!name) {
      Alert.alert('Nom requis', 'Veuillez saisir un nom pour ce code TOTP.');
      return;
    }

    renameTotp(totpToRename, name);
    setTotpToRename(null);
  };

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={styles.header}>
        {!withoutAddButton && (
          <TouchableOpacity style={styles.headerLeft} onPress={howToEnable}>
            <MaterialIcon name="pin" color={colors.text} size={30} />
            <Text style={[styles.cardTitle, {color: colors.text}]}>TOTP</Text>
          </TouchableOpacity>
        )}
        {displayTimer && (
          <CountdownCircleTimer
            isPlaying={Object.keys(totpObjects).length > 0}
            duration={30}
            initialRemainingTime={getTimeToNextPeriod()}
            colors={[colors.primary]}
            trailColor="transparent"
            size={50}
            strokeWidth={5}
            onComplete={() => {
              // Met à jour les codes quand le timer atteint 0
              const newCodes = {};
              Object.keys(totpObjects).forEach(secret => {
                newCodes[secret] = Totp.token(secret, totpObjects[secret]);
              });
              setCodes(newCodes);
              return {shouldRepeat: true};
            }}>
            {({remainingTime}) => (
              <Text style={{color: colors.text, fontWeight: 'bold'}}>
                {remainingTime}
              </Text>
            )}
          </CountdownCircleTimer>
        )}
      </View>
      <View style={styles.content}>
        <FlatList
          data={Object.entries(totpObjects)}
          renderItem={({item}) => (
            <RenderTotp
              item={item}
              code={codes[item[0]]}
              onDelete={() => onDelete(item[0])}
              onRename={() => openRename(item[0], Totp.getName(item[1]))}
            />
          )}
          keyExtractor={item => item[0]}
          ListEmptyComponent={
            <Text style={{color: colors.text, fontSize:14}}>
              Aucun TOTP configuré
            </Text>
          }
          ItemSeparatorComponent={TotpSeparator}
        />
      </View>
      <Modal
        visible={Boolean(totpToRename)}
        transparent
        animationType="fade"
        onRequestClose={() => setTotpToRename(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.renameDialog, {backgroundColor: colors.card}]}>
            <Text style={[styles.dialogTitle, {color: colors.text}]}>Renommer le code TOTP</Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              style={[styles.renameInput, {borderColor: colors.border, color: colors.text}]}
              placeholder="Nom du code"
              placeholderTextColor="#777"
              autoFocus
              selectTextOnFocus
              onSubmitEditing={confirmRename}
              returnKeyType="done"
            />
            <View style={styles.dialogActions}>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setTotpToRename(null)}
                style={styles.dialogButton}>
                <Text style={[styles.cancelText, {color: colors.text}]}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={confirmRename}
                style={[styles.dialogButton, styles.confirmButton, {backgroundColor: colors.primary}]}>
                <Text style={styles.confirmText}>Enregistrer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default TotpScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    rowGap: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
  },
  separator: {
    height: 1,
    marginHorizontal: 16,
    opacity: 0.55,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  renameDialog: {
    borderRadius: 16,
    padding: 20,
    width: '100%',
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  renameInput: {
    borderWidth: 1,
    borderRadius: 8,
    fontSize: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'flex-end',
    marginTop: 20,
  },
  dialogButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 14,
  },
  confirmButton: {
    borderRadius: 8,
  },
  cancelText: {
    fontWeight: '600',
  },
  confirmText: {
    color: '#fff',
    fontWeight: '600',
  },
});
