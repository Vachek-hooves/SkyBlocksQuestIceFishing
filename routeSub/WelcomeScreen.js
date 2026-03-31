import React from 'react';
import {useRef, useState, useEffect} from 'react';
import {
  ImageBackground,
  ActivityIndicator,
  Animated,
  StyleSheet,
  Dimensions,
} from 'react-native';
import {getLocales} from 'react-native-localize';

const {width: screenWidth} = Dimensions.get('window');

const image1 = require('../loader/image1.jpg');
const image2 = require('../loader/image2.jpg');

const WelcomeScreen = () => {
  const slideAnim1 = useRef(new Animated.Value(0)).current;

  const [isB, setIsB] = useState(false);

  const images = [image1, image2];

  useEffect(() => {
    const loc = getLocales();
    const mapedArr = loc.map(item => item.countryCode);

    // console.log(mapedArr.includes('BR'));
    if (mapedArr.includes('BR')) {
      setIsB(true);
    }

    // Wait 1 seconds, then slide to second image
    const timer = setTimeout(() => {
      // Animate current image out (slide left)
      Animated.timing(slideAnim1, {
        toValue: -screenWidth,
        duration: 600,
        useNativeDriver: true,
      }).start();
    }, 300);

    return () => clearTimeout(timer);
  }, [slideAnim1]);

  return (
    <ImageBackground source={isB ? images[1] : images[0]} style={style.main}>
      <ActivityIndicator color="gold" size="large" />
    </ImageBackground>
  );
};

export default WelcomeScreen;

const style = StyleSheet.create({
  main: {width: '100%', height: '100%', justifyContent: 'center'},
});
