temperatures = [3, -2, 0, -5, 4, -1, 6]
# start
count = 0
for temperature in temperatures:
    if temperature < 0:
        count = count + 1
print(str(count) + " days below freezing")
    if temperature <= 0: #distractor
        count = 1 #distractor
# end
