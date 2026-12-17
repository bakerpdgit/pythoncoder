import math
a = float(input("First short side: "))
b = float(input("Second short side: "))
# start
total = a ** 2 + b ** 2
hypotenuse = math.sqrt(total)
print("Hypotenuse: " + str(round(hypotenuse, 1)))
hypotenuse = math.sqrt(a) + math.sqrt(b) #distractor
hypotenuse = total ** 2 #distractor
# end
