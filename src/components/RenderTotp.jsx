import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import React, {useRef} from 'react';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import {useTheme} from '@react-navigation/native';
import {Totp} from '../utils/totp';
import { Clipboard } from 'react-native';
import { Toast } from 'toastify-react-native';

const RenderTotp = ({item, code, onDelete, onRename}) => {
  const {colors} = useTheme();
  const [, entry] = item;
  const name = Totp.getName(entry);
  const swipeableRef = useRef(null);

  const closeActions = () => swipeableRef.current?.close();

  const renderRightActions = () => (
    <View style={styles.actions}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Renommer ${name}`}
        style={[styles.actionButton, {backgroundColor: colors.primary}]}
        onPress={() => {
          closeActions();
          onRename();
        }}>
        <Icon name="pencil" size={20} color="#fff" />
        <Text style={styles.actionText}>Renommer</Text>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Supprimer ${name}`}
        style={[styles.actionButton, styles.deleteButton]}
        onPress={() => {
          closeActions();
          onDelete();
        }}>
        <Icon name="delete" size={20} color="#fff" />
        <Text style={styles.actionText}>Supprimer</Text>
      </TouchableOpacity>
    </View>
  );
  const copyToClipboard = () => {
    Clipboard.setString(code);
    Toast.show({
      type: 'success',
      text1: 'Code copié dans le presse-papier',
      position: 'top',
      visibilityTime: 6000,
    });
  }

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      containerStyle={styles.swipeable}
      overshootRight={false}>
      <TouchableOpacity
        activeOpacity={1}
        accessibilityActions={[
          {name: 'rename', label: 'Renommer'},
          {name: 'delete', label: 'Supprimer'},
        ]}
        onAccessibilityAction={({nativeEvent}) => {
          if (nativeEvent.actionName === 'rename') onRename();
          if (nativeEvent.actionName === 'delete') onDelete();
        }}
        style={[styles.container, {backgroundColor: colors.card}]}
        onPress={copyToClipboard}
        onLongPress={() => swipeableRef.current?.openRight()}
        delayLongPress={400}>
        <View>
          <Text style={[styles.code, {color: colors.text}]}>
            {Totp.formatCode(code)}
          </Text>
        </View>
        <View style={styles.nameRow}>
          <Text style={{color: colors.text}}>{name}</Text>
        </View>
      </TouchableOpacity>
    </Swipeable>
  );
};

export default RenderTotp;

const styles = StyleSheet.create({
  container: {
    padding: 8,
  },
  swipeable: {
    borderRadius: 12,
    marginHorizontal: 5,
    marginVertical: 2,
    overflow: 'hidden',
  },
  code: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actions: {
    flexDirection: 'row',
  },
  actionButton: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: 92,
  },
  deleteButton: {
    backgroundColor: '#B42318',
  },
  actionText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  icon: {},
});
