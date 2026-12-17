age = int(input("How old are you? "))
# start
oldEnough = age >= 8
oldEnough = age > 8 #distractor
# end
height = int(input("How tall are you in cm? "))
# start
tallEnough = height >= 120
tallEnough = height <= 120 #distractor
# end
# start
canRide = oldEnough and tallEnough
canRide = oldEnough or tallEnough #distractor
# end
print("Allowed on the ride: " + str(canRide))
