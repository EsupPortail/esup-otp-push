import React, {useEffect, useRef} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import {useTheme} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import {storage} from '../utils/storage';
import {desync, getName} from '../services/auth';
import {useOtpServersStore} from '../stores/useOtpServersStore';
import {getHelpByKey} from '../data/helpData';

const PushServerItem = ({name, onDelete}) => {
  const {colors} = useTheme();
  const swipeableRef = useRef(null);

  const closeActions = () => swipeableRef.current?.close();

  const renderRightActions = () => (
    <View style={[styles.actions, {backgroundColor: colors.card}]}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Supprimer ${name}`}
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
        accessibilityLabel={name}
        accessibilityRole="button"
        onAccessibilityAction={({nativeEvent}) => {
          if (nativeEvent.actionName === 'delete') onDelete();
        }}
        onLongPress={() => swipeableRef.current?.openRight()}
        delayLongPress={400}
        style={[styles.serverButton, {backgroundColor: colors.card}]}>
        <Text numberOfLines={1} style={[styles.serverText, {color: colors.text}]}>
          {name}
        </Text>
      </TouchableOpacity>
    </Swipeable>
  );
};

const PushSeparator = () => {
  const {colors} = useTheme();

  return <View style={[styles.separator, {backgroundColor: colors.border}]} />;
};

const PushScreen = ({withoutAddButton, containerStyle}) => {
  const {colors} = useTheme();
  const otpServers = useOtpServersStore(state => state.otpServers);
  const setOtpServers = useOtpServersStore(state => state.setOtpServers);

  useEffect(() => {
    try {
      //storage.set('otpServers', JSON.stringify(otpServers));
      console.log('📱 otpServers persistés dans storage:', otpServers);
    } catch (e) {
      console.error('Erreur de sauvegarde dans storage:', e.message);
    }
  }, [otpServers]);

  const howToEnable = () => {
    const status = storage.getString('pushPermissionStatus');
    if (status === 'denied' || status === 'never_ask_again') {
      Alert.alert(
        'Autoriser les notifications PUSH',
        'Pour utiliser cette méthode, activez la fonctionnalité PUSH dans les réglages de votre appareil.',
        [,
          {text: 'Plus tard'},
          {
            text: 'Ouvrir les réglages',
            onPress: () => {
              if (Platform.OS === 'ios') {
                Linking.openURL('app-settings:');
              } else {
                Linking.openSettings();
              }
            },
          }
        ]
      );
      return;
    }
    const data = getHelpByKey('push');
    if (data) {
      Alert.alert(data.title, data.content)
    }
  }

  const handleDelete = async serverKey => {
    const confirm = await new Promise(resolve => {
      Alert.alert(
        'Supprimer serveur',
        'Êtes-vous sûr de vouloir supprimer ce serveur ?',
        [
          {text: 'Annuler', style: 'cancel', onPress: () => resolve(false)},
          {
            text: 'Supprimer',
            style: 'destructive',
            onPress: () => resolve(true),
          },
        ],
      );
    });
    if (!confirm) return;

    try {
      await desync(serverKey, otpServers, setOtpServers);
      console.log('📱 Serveur supprimé:', serverKey);
    } catch (e) {
      console.error('❌ Erreur suppression serveur:', e);
    }
  };

  const renderServerItem = ({item}) => {
    const server = otpServers[item.key];
    if (!server) return null;

    return (
      <PushServerItem
        name={getName(item.key, otpServers) || 'Serveur sans nom'}
        onDelete={() => handleDelete(item.key)}
      />
    );
  };

  const serverList = Object.keys(otpServers)
    .filter(key => {
      const s = otpServers[key];
      return s && s.host && s.uid;
    })
    .map(key => ({key}));

  return (
    <GestureHandlerRootView
      style={[styles.container, {backgroundColor: colors.background}, containerStyle]}>
      {!withoutAddButton && (
        <TouchableOpacity style={styles.header} onPress={howToEnable}>
          <Icon name="bell-badge-outline" color={colors.text} size={30} />
          <Text style={[styles.cardTitle, {color: colors.text}]}>PUSH</Text>
        </TouchableOpacity>
      )}
      <View style={styles.content}>
        <FlatList
          data={serverList}
          renderItem={renderServerItem}
          keyExtractor={item => item.key}
          ItemSeparatorComponent={PushSeparator}
          ListEmptyComponent={
            <Text style={{color: colors.text, fontSize:14, marginTop: 15}}>
              Aucun serveur PUSH configuré
            </Text>
          }
        />
      </View>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, padding: 20},
  card: {borderRadius: 8, padding: 10, marginTop: 20},
  cardTitle: {fontSize: 18, fontWeight: 'bold'},
  swipeable: {
    borderRadius: 12,
    marginHorizontal: 5,
    overflow: 'hidden',
  },
  serverButton: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 56,
    paddingHorizontal: 12,
  },
  serverText: {flex: 1, fontSize: 16, fontWeight: '600'},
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
  emptyText: {fontSize: 16, textAlign: 'center', marginTop: 20},
  header: {flexDirection: 'row', alignItems: 'center', gap: 10},
  content: {display: 'flex', flexDirection: 'column'},
  separator: {
    height: 1,
    marginHorizontal: 16,
    opacity: 0.55,
  },
});

export default PushScreen;
